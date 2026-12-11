import { json, type RequestHandler } from '@sveltejs/kit';
import { validateUploadedImageBlob } from '$lib/server/mediaValidation';
import { checkD1SchemaReady } from '$lib/server/cloudflare';
import { recordTryOnJobInDb } from '$lib/server/repositories/productsRepo';
import { verifySessionOwnsTenant } from '$lib/server/serverStore';

// Wearo documents a synchronous generation request that can take over a minute.
const UPSTREAM_TIMEOUT_MS = 150_000;
const MAX_IMAGE_BYTES = 8 * 1024 * 1024;

function toDataUri(buffer: ArrayBuffer, mimeType: string): string {
	const bytes = new Uint8Array(buffer);
	let binary = '';
	const chunkSize = 0x8000;
	for (let offset = 0; offset < bytes.length; offset += chunkSize) {
		binary += String.fromCharCode(...bytes.subarray(offset, offset + chunkSize));
	}
	return `data:${mimeType};base64,${btoa(binary)}`;
}

function isPublicHttpsUrl(value: string): boolean {
	try {
		const url = new URL(value);
		return url.protocol === 'https:' && !['localhost', '127.0.0.1'].includes(url.hostname);
	} catch {
		return false;
	}
}

export const POST: RequestHandler = async ({ request, locals, platform }) => {
	if (!locals.session) {
		return json(
			{
				status: 'failed',
				messageEn: 'Merchant authentication is required before submitting Virtual Try-On.',
				messageAr: 'يجب تسجيل الدخول كصاحب متجر لإرسال طلب التجربة الافتراضية.'
			},
			{ status: 401 }
		);
	}

	const headerTenant = request.headers.get('x-tenant-id')?.trim();
	if (headerTenant && headerTenant !== locals.session.activeTenantId) {
		return json(
			{
				status: 'failed',
				messageEn: 'Cross-tenant header mismatch denied.',
				messageAr: 'تم رفض محاولة الوصول إلى متجر آخر.'
			},
			{ status: 403 }
		);
	}

	const ownsTenant = await verifySessionOwnsTenant(
		locals.session,
		locals.session.activeTenantId,
		platform
	);
	if (!ownsTenant) {
		return json(
			{
				status: 'failed',
				messageEn: 'Store ownership verification failed.',
				messageAr: 'فشل التحقق من ملكية المتجر.'
			},
			{ status: 403 }
		);
	}

	const tenantId = locals.session.activeTenantId;
	let formData: FormData;
	try {
		formData = await request.formData();
	} catch {
		return json(
			{
				status: 'failed',
				messageEn: 'Expected multipart/form-data containing the customer photo.',
				messageAr: 'يجب إرسال الطلب بصيغة multipart/form-data متضمنًا صورة المستخدم.'
			},
			{ status: 400 }
		);
	}

	if (String(formData.get('consentGranted') ?? '') !== 'true') {
		return json(
			{
				status: 'failed',
				messageEn: 'Customer photo upload requires explicit consent.',
				messageAr: 'يتطلب إرسال الصورة موافقة صريحة.'
			},
			{ status: 403 }
		);
	}

	const productId = String(formData.get('productId') ?? '').trim();
	const productName = String(formData.get('productName') ?? '').trim();
	const garmentImageUrl = String(formData.get('garmentImageUrl') ?? '').trim();
	const customerPhoto = formData.get('customerPhoto');
	const garmentImage = formData.get('garmentImage');

	if (!productId) {
		return json(
			{ status: 'failed', messageEn: 'Target productId is required.', messageAr: 'معرف المنتج مطلوب.' },
			{ status: 400 }
		);
	}
	if (!(customerPhoto instanceof Blob)) {
		return json(
			{ status: 'failed', messageEn: 'Customer photo binary file is missing.', messageAr: 'ملف صورة المستخدم مفقود.' },
			{ status: 400 }
		);
	}

	const photoCheck = await validateUploadedImageBlob(customerPhoto, 'customer photo');
	if (!photoCheck.ok) {
		return json(
			{ status: 'failed', messageEn: photoCheck.errorEn, messageAr: photoCheck.errorAr },
			{ status: photoCheck.status }
		);
	}
	if (photoCheck.buffer.byteLength > MAX_IMAGE_BYTES) {
		return json(
			{ status: 'failed', messageEn: 'Customer photo exceeds the 8 MB limit.', messageAr: 'حجم صورة المستخدم يتجاوز 8 ميجابايت.' },
			{ status: 413 }
		);
	}

	let garmentCheck: { ok: true; mimeType: string; buffer: ArrayBuffer } | undefined;
	if (garmentImage instanceof Blob && garmentImage.size > 0) {
		const checked = await validateUploadedImageBlob(garmentImage, 'garment photo');
		if (!checked.ok) {
			return json(
				{ status: 'failed', messageEn: checked.errorEn, messageAr: checked.errorAr },
				{ status: checked.status }
			);
		}
		if (checked.buffer.byteLength > MAX_IMAGE_BYTES) {
			return json(
				{ status: 'failed', messageEn: 'Product image exceeds the 8 MB limit.', messageAr: 'حجم صورة المنتج يتجاوز 8 ميجابايت.' },
				{ status: 413 }
			);
		}
		garmentCheck = checked;
	}

	const tryOnUrl = platform?.env?.TRYON_API_URL || process.env.TRYON_API_URL;
	const tryOnKey = platform?.env?.TRYON_API_KEY || process.env.TRYON_API_KEY;
	const jobId = `job_${crypto.randomUUID().slice(0, 10)}`;

	if (!tryOnUrl || !tryOnKey) {
		const db = platform?.env?.DB;
		if (db && (await checkD1SchemaReady(db))) {
			await recordTryOnJobInDb(db, {
				id: jobId, tenantId, productId, status: 'provider_offline',
				provider: 'unconfigured', consentGranted: true,
				errorMessage: 'TRYON_API_URL / TRYON_API_KEY not configured'
			}).catch(() => undefined);
		}
		return json(
			{
				status: 'provider_offline',
				code: 'TRYON_PROVIDER_NOT_CONFIGURED',
				providerName: 'Wearo (Disconnected)',
				receivedCustomerPhotoBytes: photoCheck.buffer.byteLength,
				messageEn: 'Wearo credentials are not configured on this Worker.',
				messageAr: 'إعدادات Wearo غير مضبوطة على Worker.'
			},
			{ status: 503 }
		);
	}

	if (tryOnUrl !== 'https://api.wearo.io/functions/v1/tryon-api') {
		return json(
			{ status: 'failed', messageEn: 'TRYON_API_URL does not match the documented Wearo endpoint.', messageAr: 'رابط Wearo غير مطابق للرابط الرسمي.' },
			{ status: 500 }
		);
	}

	if (!garmentCheck && !isPublicHttpsUrl(garmentImageUrl)) {
		return json(
			{ status: 'failed', messageEn: 'A product image file or public HTTPS garmentImageUrl is required.', messageAr: 'يلزم إرسال ملف صورة المنتج أو رابط HTTPS عام للصورة.' },
			{ status: 400 }
		);
	}

	const wearoPayload: Record<string, string> = {
		userPhoto: toDataUri(photoCheck.buffer, photoCheck.mimeType),
		productImage: garmentCheck
			? toDataUri(garmentCheck.buffer, garmentCheck.mimeType)
			: garmentImageUrl,
		locale: 'en'
	};
	if (productName) wearoPayload.clothingType = productName.slice(0, 80);

	try {
		const upstream = await fetch(tryOnUrl, {
			method: 'POST',
			headers: {
				'Content-Type': 'application/json',
				'X-API-Key': tryOnKey
			},
			body: JSON.stringify(wearoPayload),
			signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS)
		});

		const responseText = await upstream.text();
		let result: { success?: boolean; resultUrl?: string; error?: string; errorCode?: string };
		try {
			result = JSON.parse(responseText);
		} catch {
			result = { error: 'Wearo returned a non-JSON response.' };
		}

		if (!upstream.ok || result.success !== true || !result.resultUrl) {
			const safeError = result.error || result.errorCode || `Wearo returned HTTP ${upstream.status}.`;
			return json(
				{
					status: 'failed',
					providerName: 'Wearo',
					providerStatus: upstream.status,
					providerCode: result.errorCode,
					messageEn: safeError,
					messageAr: `فشل Wearo برمز HTTP ${upstream.status}. راجع تفاصيل الخطأ.`
				},
				{ status: upstream.status === 402 ? 402 : upstream.status === 422 ? 422 : 502 }
			);
		}

		return json({
			status: 'succeeded',
			providerName: 'Wearo',
			resultImageUrl: result.resultUrl,
			tryOnId: undefined,
			messageEn: 'Virtual Try-On completed by Wearo.',
			messageAr: 'اكتملت تجربة الملابس الافتراضية بواسطة Wearo.'
		});
	} catch (err) {
		const isTimeout = err instanceof Error && (err.name === 'TimeoutError' || err.name === 'AbortError');
		return json(
			{
				status: 'failed',
				providerName: 'Wearo',
				messageEn: isTimeout
					? 'Wearo generation exceeded the 150-second upstream timeout.'
					: 'Unable to reach Wearo API. Check Worker network/runtime logs.',
				messageAr: isTimeout
					? 'تجاوز توليد Wearo مهلة الانتظار البالغة 150 ثانية.'
					: 'تعذر الاتصال بخدمة Wearo. راجع سجلات Worker.'
			},
			{ status: isTimeout ? 504 : 502 }
		);
	}
};
