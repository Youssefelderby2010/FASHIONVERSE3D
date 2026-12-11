import type { D1DatabaseLike, R2BucketLike } from '../../app.d';

export interface CloudflareBindingsStatus {
	d1Connected: boolean;
	d1SchemaReady: boolean;
	r2Connected: boolean;
	tryOnApiConnected: boolean;
	runtimeMode: 'cloudflare-bindings' | 'phase1-local-demo';
}

export async function checkD1SchemaReady(db?: D1DatabaseLike): Promise<boolean> {
	if (!db) return false;
	try {
		const row = await db
			.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'products'")
			.first<{ name?: string }>();
		return Boolean(row?.name);
	} catch {
		return false;
	}
}

export async function inspectCloudflarePlatform(
	platform?: App.Platform
): Promise<CloudflareBindingsStatus> {
	const db: D1DatabaseLike | undefined = platform?.env?.DB;
	const r2: R2BucketLike | undefined = platform?.env?.MEDIA_BUCKET;
	const imageKitReady = Boolean(platform?.env?.IMAGEKIT_PRIVATE_KEY && platform?.env?.IMAGEKIT_URL_ENDPOINT);
	const tryOnUrl = platform?.env?.TRYON_API_URL || process.env.TRYON_API_URL;
	const tryOnKey = platform?.env?.TRYON_API_KEY || process.env.TRYON_API_KEY;

	const d1Connected = Boolean(db);
	const d1SchemaReady = await checkD1SchemaReady(db);
	const r2Connected = Boolean(r2);
	const tryOnApiConnected = Boolean(tryOnUrl && tryOnKey);

	return {
		d1Connected,
		d1SchemaReady,
		r2Connected,
		tryOnApiConnected,
		runtimeMode:
			d1Connected && d1SchemaReady && (r2Connected || imageKitReady) ? 'cloudflare-bindings' : 'phase1-local-demo'
	};
}

export function buildTenantR2Key(tenantId: string, productId: string, fileName: string): string {
	const safeTenant = tenantId.replace(/[^a-zA-Z0-9_-]/g, '');
	const safeProduct = productId.replace(/[^a-zA-Z0-9_-]/g, '') || 'draft';
	const safeFile = fileName.replace(/[^a-zA-Z0-9._-]/g, '_').replace(/^\.+/, '');
	const rand = crypto.randomUUID().slice(0, 8);
	return `tenants/${safeTenant}/products/${safeProduct}/${Date.now()}_${rand}_${safeFile || 'asset'}`;
}

export function isR2KeyAuthorizedForTenants(key: string, ownedTenantIds: string[]): boolean {
	if (!key || key.includes('..') || key.startsWith('/')) return false;
	return ownedTenantIds.some((tenantId) => {
		const safeTenant = tenantId.replace(/[^a-zA-Z0-9_-]/g, '');
		return safeTenant.length > 0 && key.startsWith(`tenants/${safeTenant}/`);
	});
}
