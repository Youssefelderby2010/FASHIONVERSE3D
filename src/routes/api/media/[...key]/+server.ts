import { json, type RequestHandler } from '@sveltejs/kit';

export const DELETE: RequestHandler = async ({ locals, params, platform }) => {
	if (!locals.session) return json({ error: 'Authentication required.' }, { status: 401 });
	const key = decodeURIComponent(params.key ?? '');
	if (!key.startsWith('imagekit/')) {
		return json({ error: 'Only ImageKit media assets are supported.' }, { status: 404 });
	}
	if (!locals.session.activeTenantId || !platform?.env?.IMAGEKIT_PRIVATE_KEY) {
		return json({ deleted: false, error: 'ImageKit is not configured.' }, { status: 503 });
	}
	const parts = key.slice('imagekit/'.length).split('/');
	const [tenantId, fileId] = parts;
	if (parts.length !== 2 || tenantId !== locals.session.activeTenantId || !fileId) {
		return json({ error: 'Forbidden: ImageKit asset does not belong to the active store.' }, { status: 403 });
	}
	const headers = { Authorization: `Basic ${btoa(`${platform.env.IMAGEKIT_PRIVATE_KEY}:`)}` };
	const fileUrl = `https://api.imagekit.io/v1/files/${encodeURIComponent(fileId)}`;
	const detailsResponse = await fetch(fileUrl, { headers });
	if (detailsResponse.status === 404) return json({ deleted: false, error: 'ImageKit asset not found.' }, { status: 404 });
	if (!detailsResponse.ok) return json({ deleted: false, error: 'ImageKit asset verification failed.' }, { status: 502 });
	const details = await detailsResponse.json() as { filePath?: string };
	const expectedFolder = `/fashionverse/tenants/${tenantId}/products/`;
	if (!details.filePath?.startsWith(expectedFolder)) {
		return json({ error: 'Forbidden: ImageKit asset path does not belong to this store.' }, { status: 403 });
	}
	const response = await fetch(fileUrl, { method: 'DELETE', headers });
	if (!response.ok && response.status !== 404) return json({ deleted: false, error: 'ImageKit deletion failed.' }, { status: 502 });
	return json({ deleted: true, storage: 'imagekit', fileId });
};
