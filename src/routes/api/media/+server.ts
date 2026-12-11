import { json, type RequestHandler } from '@sveltejs/kit';
import { buildTenantR2Key } from '$lib/server/cloudflare';
import { validateUploadedImageBlob, validateUploadedModelBlob } from '$lib/server/mediaValidation';
import { verifySessionOwnsTenant } from '$lib/server/serverStore';

function imageKitAuth(privateKey: string): string {
	return `Basic ${btoa(`${privateKey}:`)}`;
}

export const POST: RequestHandler = async ({ locals, platform, request }) => {
	if (!locals.session) return json({ error: 'Authentication required for media uploads.' }, { status: 401 });
	const tenantId = locals.session.activeTenantId;
	if (!(await verifySessionOwnsTenant(locals.session, tenantId, platform))) {
		return json({ error: 'Forbidden: store ownership check failed.' }, { status: 403 });
	}

	let formData: FormData;
	try { formData = await request.formData(); }
	catch { return json({ error: 'Expected multipart/form-data upload.' }, { status: 400 }); }

	const file = formData.get('file');
	const kind = String(formData.get('kind') ?? 'image');
	const productId = String(formData.get('productId') ?? 'draft').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 80) || 'draft';
	if (!(file instanceof File)) return json({ error: 'Missing "file" upload field.' }, { status: 400 });

	if (kind === 'image') {
		const check = await validateUploadedImageBlob(file, 'product image');
		if (!check.ok) return json({ error: check.errorEn, errorAr: check.errorAr }, { status: check.status });
		const env = platform?.env;
		if (!env?.IMAGEKIT_PRIVATE_KEY || !env.IMAGEKIT_URL_ENDPOINT) {
			return json({ error: 'ImageKit is not configured. Add IMAGEKIT_PRIVATE_KEY and IMAGEKIT_URL_ENDPOINT.' }, { status: 503 });
		}
		const upload = new FormData();
		upload.append('file', new Blob([check.buffer], { type: check.mimeType }), file.name);
		upload.append('fileName', file.name);
		upload.append('folder', `/fashionverse/tenants/${tenantId}/products/${productId}`);
		upload.append('useUniqueFileName', 'true');
		const response = await fetch('https://upload.imagekit.io/api/v1/files/upload', {
			method: 'POST',
			headers: { Authorization: imageKitAuth(env.IMAGEKIT_PRIVATE_KEY) },
			body: upload
		});
		if (!response.ok) {
			const detail = await response.text();
			return json({ error: 'ImageKit upload failed.', detail: detail.slice(0, 500) }, { status: 502 });
		}
		const uploaded = await response.json() as { url?: string; fileId?: string; name?: string };
		if (!uploaded.url || !uploaded.fileId) return json({ error: 'ImageKit returned an incomplete upload response.' }, { status: 502 });
		return json({
			storage: 'imagekit',
			url: uploaded.url,
			imageKitFileId: uploaded.fileId,
			fileName: uploaded.name ?? file.name,
			contentType: check.mimeType,
			sizeBytes: check.buffer.byteLength
		}, { status: 201 });
	}

	if (kind !== 'model3d') return json({ error: 'Unsupported media kind.' }, { status: 400 });
	const check = await validateUploadedModelBlob(file);
	if (!check.ok) return json({ error: check.errorEn, errorAr: check.errorAr }, { status: check.status });
	const r2 = platform?.env?.MEDIA_BUCKET;
	if (!r2) {
		return json({
			storage: 'indexeddb_required',
			r2Bound: false,
			message: 'R2 MEDIA_BUCKET is not bound; the 3D model will be kept in browser IndexedDB until R2 is configured.'
		});
	}
	const r2Key = buildTenantR2Key(tenantId, productId, file.name);
	await r2.put(r2Key, check.buffer, {
		httpMetadata: { contentType: check.mimeType },
		customMetadata: { tenantId, uploadedBy: locals.session.userId }
	});
	return json({
		storage: 'r2', r2Bound: true, r2Key,
		url: `/api/media/${encodeURI(r2Key)}`,
		contentType: check.mimeType, sizeBytes: check.buffer.byteLength
	}, { status: 201 });
};
