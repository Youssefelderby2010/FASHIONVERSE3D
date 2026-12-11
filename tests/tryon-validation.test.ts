import test from 'node:test';
import assert from 'node:assert/strict';
import {
	detectImageMimeFromBytes,
	validateUploadedImageBlob
} from '$lib/server/mediaValidation';
import { submitTryOnRequest } from '$lib/services/tryonClient';

test('detectImageMimeFromBytes validates real JPEG/PNG/WEBP signatures and rejects spoofed files', async () => {
	assert.equal(
		detectImageMimeFromBytes(new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0])),
		'image/jpeg'
	);
	assert.equal(
		detectImageMimeFromBytes(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0])),
		'image/png'
	);
	assert.equal(
		detectImageMimeFromBytes(
			new Uint8Array([0x52, 0x49, 0x46, 0x46, 0x24, 0, 0, 0, 0x57, 0x45, 0x42, 0x50])
		),
		'image/webp'
	);

	// Text masquerading as image/jpeg must fail magic-byte validation
	const spoofed = new Blob(['<script>alert(1)</script>'], { type: 'image/jpeg' });
	const res = await validateUploadedImageBlob(spoofed, 'customer photo');
	assert.equal(res.ok, false);
	if (!res.ok) {
		assert.equal(res.status, 415);
	}
});

test('submitTryOnRequest sends real multipart FormData binary photo, enforces consent, handles 503 offline and timeout', async () => {
	const fakeJpeg = new File(
		[new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0])],
		'customer.jpg',
		{ type: 'image/jpeg' }
	);
	const fakeGarment = new Blob(
		[new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0])],
		{ type: 'image/png' }
	);

	// 1. Missing consent blocks request client-side
	const noConsent = await submitTryOnRequest({
		tenantId: 'tenant_noir_atelier',
		productId: 'prod_1',
		productName: 'Trench',
		customerPhotoFile: fakeJpeg,
		customerPhotoPreviewUrl: 'blob:preview',
		consentGranted: false
	});
	assert.equal(noConsent.status, 'failed');

	// 2. Real multipart FormData sent + honest 503 provider_offline handling
	let capturedBody: BodyInit | null | undefined;
	const offlineJob = await submitTryOnRequest({
		tenantId: 'tenant_noir_atelier',
		productId: 'prod_1',
		productName: 'Trench',
		customerPhotoFile: fakeJpeg,
		customerPhotoPreviewUrl: 'blob:preview',
		garmentImageBlob: fakeGarment,
		garmentImageUrl: '/images/product_obsidian_coat_1796976517851.jpg',
		consentGranted: true,
		fetchFn: async (_url, init) => {
			capturedBody = init?.body;
			return new Response(
				JSON.stringify({
					status: 'provider_offline',
					providerName: 'External AI Try-On Provider (Disconnected)',
					messageEn: 'Not configured'
				}),
				{ status: 503, headers: { 'Content-Type': 'application/json' } }
			);
		}
	});
	assert.equal(offlineJob.status, 'provider_offline');
	assert.ok(capturedBody instanceof FormData);
	const uploadedCustomer = capturedBody.get('customerPhoto');
	const uploadedGarment = capturedBody.get('garmentImage');
	assert.ok(uploadedCustomer instanceof File || uploadedCustomer instanceof Blob);
	assert.equal(uploadedCustomer.size, fakeJpeg.size);
	assert.ok(uploadedGarment instanceof Blob);
	assert.equal(uploadedGarment.size, fakeGarment.size);

	// 3. Timeout aborts cleanly without hanging
	const timedOut = await submitTryOnRequest({
		tenantId: 'tenant_noir_atelier',
		productId: 'prod_1',
		productName: 'Trench',
		customerPhotoFile: fakeJpeg,
		customerPhotoPreviewUrl: 'blob:preview',
		consentGranted: true,
		timeoutMs: 25,
		fetchFn: (_url, init) =>
			new Promise((_resolve, reject) => {
				init?.signal?.addEventListener('abort', () => {
					const abortErr = new Error('The operation was aborted');
					abortErr.name = 'AbortError';
					reject(abortErr);
				});
			})
	});
	assert.equal(timedOut.status, 'failed');
	assert.match(timedOut.messageEn, /timed out/i);
});
