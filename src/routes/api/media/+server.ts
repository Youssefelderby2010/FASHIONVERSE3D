import { json, type RequestHandler } from '@sveltejs/kit';
import { buildTenantR2Key } from '$lib/server/cloudflare';
import {
	validateUploadedImageBlob,
	validateUploadedModelBlob
} from '$lib/server/mediaValidation';
import { verifySessionOwnsTenant } from '$lib/server/serverStore';

export const POST: RequestHandler = async ({ locals, platform, request }) => {
	if (!locals.session) {
		return json({ error: 'Authentication required for media uploads.' }, { status: 401 });
	}
	const owns = await verifySessionOwnsTenant(locals.session, locals.session.activeTenantId, platform);
	if (!owns) {
		return json({ error: 'Forbidden: store ownership check failed.' }, { status: 403 });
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

	let buffer: ArrayBuffer;
	let contentType: string;

	if (kind === 'model3d') {
		const check = await validateUploadedModelBlob(file);
		if (!check.ok) {
			return json({ error: check.errorEn, errorAr: check.errorAr }, { status: check.status });
		}
		buffer = check.buffer;
		contentType = check.mimeType;
	} else {
		const check = await validateUploadedImageBlob(file, 'product image');
		if (!check.ok) {
			return json({ error: check.errorEn, errorAr: check.errorAr }, { status: check.status });
		}
		buffer = check.buffer;
		contentType = check.mimeType;
	}

	const r2 = platform?.env?.MEDIA_BUCKET;
	if (!r2) {
		return json({
			storage: 'indexeddb_required',
			r2Bound: false,
			message: 'Cloudflare R2 MEDIA_BUCKET is not bound; client should persist binary in IndexedDB.'
		});
	}

	const r2Key = buildTenantR2Key(locals.session.activeTenantId, productId, file.name);
	await r2.put(r2Key, buffer, {
		httpMetadata: { contentType },
		customMetadata: {
			tenantId: locals.session.activeTenantId,
			uploadedBy: locals.session.userId
		}
	});

	return json(
		{
			storage: 'r2',
			r2Bound: true,
			r2Key,
			url: `/api/media/${encodeURI(r2Key)}`,
			contentType,
			sizeBytes: buffer.byteLength
		},
		{ status: 201 }
	);
};
