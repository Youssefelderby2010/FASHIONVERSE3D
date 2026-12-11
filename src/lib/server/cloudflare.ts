import type { D1DatabaseLike } from '../../app.d';

export interface CloudflareBindingsStatus {
	d1Connected: boolean;
	d1SchemaReady: boolean;
	imageKitConnected: boolean;
	/** Legacy status field retained for older dashboard clients; no R2 binding is read or used. */
	r2Connected: false;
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
	const imageKitConnected = Boolean(platform?.env?.IMAGEKIT_PRIVATE_KEY && platform?.env?.IMAGEKIT_URL_ENDPOINT);
	const tryOnUrl = platform?.env?.TRYON_API_URL || process.env.TRYON_API_URL;
	const tryOnKey = platform?.env?.TRYON_API_KEY || process.env.TRYON_API_KEY;

	const d1Connected = Boolean(db);
	const d1SchemaReady = await checkD1SchemaReady(db);
	const tryOnApiConnected = Boolean(tryOnUrl && tryOnKey);

	return {
		d1Connected,
		d1SchemaReady,
		imageKitConnected,
		r2Connected: false,
		tryOnApiConnected,
		runtimeMode:
			d1Connected && d1SchemaReady && imageKitConnected ? 'cloudflare-bindings' : 'phase1-local-demo'
	};
}
