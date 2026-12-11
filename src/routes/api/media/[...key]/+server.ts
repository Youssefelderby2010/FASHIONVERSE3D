import { json, type RequestHandler } from '@sveltejs/kit';
import { isR2KeyAuthorizedForTenants } from '$lib/server/cloudflare';
import { deleteTenantImage } from '$lib/server/imagekit';

export const GET: RequestHandler = async ({ locals, params, platform }) => {
	if (!locals.session) {
		return json({ error: 'Authentication required.' }, { status: 401 });
	}
	const key = decodeURIComponent(params.key ?? '');
	if (!isR2KeyAuthorizedForTenants(key, locals.session.ownedTenantIds)) {
		return json({ error: 'Forbidden: cross-tenant media access denied.' }, { status: 403 });
	}
	const r2 = platform?.env?.MEDIA_BUCKET;
	if (!r2) {
		return json({ error: 'Legacy R2 media bucket is not bound.' }, { status: 503 });
	}
	const object = await r2.get(key);
	if (!object) return json({ error: 'Media asset not found.' }, { status: 404 });
	const payload = object.body ?? (await object.arrayBuffer());
	return new Response(payload, {
		status: 200,
		headers: {
			'Content-Type': object.httpMetadata?.contentType || 'application/octet-stream',
			'X-Content-Type-Options': 'nosniff',
			'Cache-Control': 'private, max-age=3600'
		}
	});
};

export const DELETE: RequestHandler = async ({ locals, params, platform }) => {
	if (!locals.session) {
		return json({ error: 'Authentication required.' }, { status: 401 });
	}
	const key = decodeURIComponent(params.key ?? '');
	if (key.startsWith('imagekit/')) {
		const privateKey = platform?.env?.IMAGEKIT_PRIVATE_KEY;
		if (!privateKey) {
			return json({ error: 'ImageKit is not configured.' }, { status: 503 });
		}
		const fileId = key.slice('imagekit/'.length);
		try {
			const deleted = await deleteTenantImage(privateKey, fileId, locals.session.activeTenantId);
			return json({ deleted, storage: 'imagekit' });
		} catch (error) {
			return json({ error: error instanceof Error ? error.message : 'ImageKit delete failed.' }, { status: 403 });
		}
	}

	if (!isR2KeyAuthorizedForTenants(key, [locals.session.activeTenantId])) {
		return json({ error: 'Forbidden: cross-tenant media deletion denied.' }, { status: 403 });
	}
	const r2 = platform?.env?.MEDIA_BUCKET;
	if (!r2) return json({ deleted: false, r2Bound: false }, { status: 503 });
	await r2.delete(key);
	return json({ deleted: true, r2Key: key });
};
