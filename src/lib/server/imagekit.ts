const IMAGEKIT_UPLOAD_URL = 'https://upload.imagekit.io/api/v1/files/upload';
const IMAGEKIT_API_BASE = 'https://api.imagekit.io/v1';

function authHeader(privateKey: string): string {
	return `Basic ${btoa(`${privateKey}:`)}`;
}

function safeSegment(value: string): string {
	const segment = value.trim();
	if (!/^[a-zA-Z0-9_-]{1,80}$/.test(segment)) {
		throw new Error('Invalid media path segment.');
	}
	return segment;
}

export interface ImageKitUploadResult {
	fileId: string;
	url: string;
	name: string;
	size: number;
	filePath: string;
}

export async function uploadTenantImage(
	privateKey: string,
	file: File,
	tenantId: string,
	productId: string
): Promise<ImageKitUploadResult> {
	const tenant = safeSegment(tenantId);
	const product = safeSegment(productId);
	const folder = `/fashionverse/tenants/${tenant}/products/${product}`;
	const form = new FormData();
	form.append('file', file, file.name);
	form.append('fileName', file.name);
	form.append('folder', folder);
	form.append('useUniqueFileName', 'true');

	const response = await fetch(IMAGEKIT_UPLOAD_URL, {
		method: 'POST',
		headers: { Authorization: authHeader(privateKey) },
		body: form
	});
	const payload = (await response.json().catch(() => ({}))) as Partial<ImageKitUploadResult> & {
		message?: string;
	};

	if (!response.ok || !payload.fileId || !payload.url || !payload.filePath) {
		throw new Error(payload.message || `ImageKit upload failed (HTTP ${response.status}).`);
	}

	return {
		fileId: payload.fileId,
		url: payload.url,
		name: payload.name || file.name,
		size: payload.size ?? file.size,
		filePath: payload.filePath
	};
}

export async function deleteTenantImage(
	privateKey: string,
	fileId: string,
	tenantId: string
): Promise<boolean> {
	if (!/^[a-zA-Z0-9_-]{5,200}$/.test(fileId)) {
		throw new Error('Invalid ImageKit file ID.');
	}
	const expectedPrefix = `/fashionverse/tenants/${safeSegment(tenantId)}/products/`;
	const headers = { Authorization: authHeader(privateKey) };
	const encodedId = encodeURIComponent(fileId);

	const detailsResponse = await fetch(`${IMAGEKIT_API_BASE}/files/${encodedId}`, {
		headers
	});
	if (detailsResponse.status === 404) return false;
	if (!detailsResponse.ok) {
		throw new Error(`ImageKit file lookup failed (HTTP ${detailsResponse.status}).`);
	}
	const details = (await detailsResponse.json()) as { filePath?: string };
	if (!details.filePath?.startsWith(expectedPrefix)) {
		throw new Error('Forbidden: ImageKit asset does not belong to the active store.');
	}

	const deleteResponse = await fetch(`${IMAGEKIT_API_BASE}/files/${encodedId}`, {
		method: 'DELETE',
		headers
	});
	if (deleteResponse.status === 404) return false;
	if (!deleteResponse.ok) {
		throw new Error(`ImageKit delete failed (HTTP ${deleteResponse.status}).`);
	}
	return true;
}
