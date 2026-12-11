import { json, type RequestHandler } from '@sveltejs/kit';
import { uploadTenantImage } from '$lib/server/imagekit';
import { validateUploadedImageBlob } from '$lib/server/mediaValidation';
import { verifySessionOwnsTenant } from '$lib/server/serverStore';

export const POST: RequestHandler = async ({ locals, platform, request }) => {
	if (!locals.session) {
		return json({ error: 'Authentication required for media uploads.', errorAr: 'سجّل الدخول أولاً لرفع الصور.' }, { status: 401 });
	}
	const tenantId = locals.session.activeTenantId;
	const owns = await verifySessionOwnsTenant(locals.session, tenantId, platform);
	if (!owns) {
		return json({ error: 'Forbidden: store ownership check failed.', errorAr: 'لا تملك صلاحية رفع الصور لهذا المتجر.' }, { status: 403 });
	}

	let formData: FormData;
	try {
		formData = await request.formData();
	} catch {
		return json({ error: 'Expected multipart/form-data upload.' }, { status: 400 });
	}

	const file = formData.get('file');
	const kind = String(formData.get('kind') ?? 'image');
	const productId = String(formData.get('productId') ?? 'draft');
	if (!(file instanceof File)) {
		return json({ error: 'Missing "file" upload field.' }, { status: 400 });
	}

	// 3D model files remain in browser IndexedDB; ImageKit is used for product photos.
	if (kind === 'model3d') {
		return json({ storage: 'indexeddb_required', message: '3D models are stored locally in IndexedDB.' });
	}
	if (kind !== 'image') {
		return json({ error: 'Unsupported media kind.' }, { status: 400 });
	}

	const check = await validateUploadedImageBlob(file, 'product image');
	if (!check.ok) {
		return json({ error: check.errorEn, errorAr: check.errorAr }, { status: check.status });
	}

	const privateKey = platform?.env?.IMAGEKIT_PRIVATE_KEY;
	if (!privateKey) {
		return json({
			error: 'ImageKit is not configured. Add IMAGEKIT_PRIVATE_KEY to the Cloudflare Worker secrets.',
			errorAr: 'ImageKit غير مُعدّ بعد. أضف IMAGEKIT_PRIVATE_KEY إلى أسرار Cloudflare Worker.'
		}, { status: 503 });
	}

	try {
		const uploaded = await uploadTenantImage(privateKey, file, tenantId, productId);
		return json({
			storage: 'imagekit',
			imageKitFileId: uploaded.fileId,
			url: uploaded.url,
			fileName: uploaded.name,
			contentType: check.mimeType,
			sizeBytes: uploaded.size
		}, { status: 201 });
	} catch (error) {
		return json({
			error: error instanceof Error ? error.message : 'ImageKit upload failed.',
			errorAr: 'فشل رفع الصورة إلى ImageKit. حاول مرة أخرى.'
		}, { status: 502 });
	}
};
