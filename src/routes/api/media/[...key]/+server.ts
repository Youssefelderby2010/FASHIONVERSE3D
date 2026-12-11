import { json, type RequestHandler } from '@sveltejs/kit';
import { isR2KeyAuthorizedForTenants } from '$lib/server/cloudflare';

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
		return json({ error: 'R2 media bucket is not bound in this runtime.' }, { status: 503 });
	}

	const object = await r2.get(key);
	if (!object) {
		return json({ error: 'Media asset not found.' }, { status: 404 });
	}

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
	if (!isR2KeyAuthorizedForTenants(key, [locals.session.activeTenantId])) {
		return json({ error: 'Forbidden: cross-tenant media deletion denied.' }, { status: 403 });
	}

	const r2 = platform?.env?.MEDIA_BUCKET;
	if (!r2) {
		return json({ deleted: false, r2Bound: false }, { status: 503 });
	}

	await r2.delete(key);
	return json({ deleted: true, r2Key: key });
};
