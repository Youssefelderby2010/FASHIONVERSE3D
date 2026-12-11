import { json, type RequestHandler } from '@sveltejs/kit';
import { isR2KeyAuthorizedForTenants } from '$lib/server/cloudflare';

export const GET: RequestHandler = async ({ locals, params, platform }) => {
	if (!locals.session) return json({ error: 'Authentication required.' }, { status: 401 });
	const key = decodeURIComponent(params.key ?? '');
	if (!isR2KeyAuthorizedForTenants(key, locals.session.ownedTenantIds)) {
		return json({ error: 'Forbidden: cross-tenant media access denied.' }, { status: 403 });
	}
	const r2 = platform?.env?.MEDIA_BUCKET;
	if (!r2) return json({ error: 'R2 media bucket is not bound in this runtime.' }, { status: 503 });
	const object = await r2.get(key);
	if (!object) return json({ error: 'Media asset not found.' }, { status: 404 });
	return new Response(object.body ?? (await object.arrayBuffer()), {
		status: 200,
		headers: {
			'Content-Type': object.httpMetadata?.contentType || 'application/octet-stream',
			'X-Content-Type-Options': 'nosniff',
			'Cache-Control': 'private, max-age=3600'
		}
	});
};

export const DELETE: RequestHandler = async ({ locals, params, platform }) => {
	if (!locals.session) return json({ error: 'Authentication required.' }, { status: 401 });
	const key = decodeURIComponent(params.key ?? '');
	if (key.startsWith('imagekit/')) {
		if (!locals.session.activeTenantId || !platform?.env?.IMAGEKIT_PRIVATE_KEY) {
			return json({ deleted: false, error: 'ImageKit is not configured.' }, { status: 503 });
		}
		const parts = key.slice('imagekit/'.length).split('/');
		const [tenantId, fileId] = parts;
		if (parts.length !== 2 || tenantId !== locals.session.activeTenantId || !fileId) {
			return json({ error: 'Forbidden: ImageKit asset does not belong to the active store.' }, { status: 403 });
		}
		const response = await fetch(`https://api.imagekit.io/v1/files/${encodeURIComponent(fileId)}`, {
			method: 'DELETE',
			headers: { Authorization: `Basic ${btoa(`${platform.env.IMAGEKIT_PRIVATE_KEY}:`)}` }
		});
		if (!response.ok && response.status !== 404) return json({ deleted: false, error: 'ImageKit deletion failed.' }, { status: 502 });
		return json({ deleted: true, storage: 'imagekit', fileId });
	}
	if (!isR2KeyAuthorizedForTenants(key, [locals.session.activeTenantId])) {
		return json({ error: 'Forbidden: cross-tenant media deletion denied.' }, { status: 403 });
	}
	const r2 = platform?.env?.MEDIA_BUCKET;
	if (!r2) return json({ deleted: false, r2Bound: false }, { status: 503 });
	await r2.delete(key);
	return json({ deleted: true, r2Key: key });
};
