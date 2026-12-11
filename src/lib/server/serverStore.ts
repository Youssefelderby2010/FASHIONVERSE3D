import type { Product, TenantStore } from '$lib/types/fashion';
import type { VerifiedSession } from '../../app.d';
import { BUILTIN_TENANTS } from '$lib/server/auth';
import { checkD1SchemaReady } from '$lib/server/cloudflare';
import {
	D1SchemaNotMigratedError,
	createTenantInDb,
	deleteProductForTenant,
	getProductByIdForTenant,
	listProductsByTenant,
	listTenantsForOwner,
	saveProductForTenant,
	verifyTenantOwnedInDb
} from '$lib/server/repositories/productsRepo';

// Ephemeral dev-mode store when D1 is unbound or unmigrated (strictly isolated by verified session & tenant_id)
const memoryTenants = new Map<string, TenantStore>(BUILTIN_TENANTS.map((t) => [t.id, t]));
const memoryProducts = new Map<string, Product[]>();
const VALID_CATEGORIES = new Set(['men', 'women', 'kids', 'accessories']);

export function validateIncomingProductPayload(
	raw: Partial<Product>
): { ok: true; data: Partial<Product> } | { ok: false; error: string } {
	const name = raw.name?.trim() ?? '';
	if (!name || name.length > 140) {
		return { ok: false, error: 'Product name (1-140 chars) is required.' };
	}
	if (typeof raw.price !== 'number' || !Number.isFinite(raw.price) || raw.price <= 0) {
		return { ok: false, error: 'Price must be a finite number greater than 0.' };
	}
	if (
		raw.discountPrice !== null &&
		raw.discountPrice !== undefined &&
		(!Number.isFinite(raw.discountPrice) || raw.discountPrice < 0 || raw.discountPrice >= raw.price)
	) {
		return { ok: false, error: 'Discount price must be lower than regular price.' };
	}
	if (!raw.category || !VALID_CATEGORIES.has(raw.category)) {
		return { ok: false, error: 'Invalid product category.' };
	}
	if (typeof raw.stock !== 'number' || !Number.isInteger(raw.stock) || raw.stock < 0) {
		return { ok: false, error: 'Stock must be a non-negative integer.' };
	}
	if (!Array.isArray(raw.images) || raw.images.length === 0) {
		return { ok: false, error: 'At least one product image is required.' };
	}
	for (const img of raw.images) {
		if (!img || typeof img.url !== 'string' || img.url.startsWith('data:')) {
			return {
				ok: false,
				error: 'Base64 data URLs are prohibited. Upload images via ImageKit or use IndexedDB fallback.'
			};
		}
	}
	if (raw.model3D && raw.model3D.url.startsWith('data:')) {
		return { ok: false, error: 'Base64 3D model URLs are prohibited.' };
	}
	return { ok: true, data: raw };
}

export async function canUseD1Storage(platform?: App.Platform): Promise<boolean> {
	const db = platform?.env?.DB;
	if (!db) return false;
	return checkD1SchemaReady(db);
}

export async function listOwnedTenantsForSession(
	session: VerifiedSession,
	platform?: App.Platform
): Promise<TenantStore[]> {
	const db = platform?.env?.DB;
	if (db && (await checkD1SchemaReady(db))) {
		try {
			const dbTenants = await listTenantsForOwner(db, session.userId);
			if (dbTenants.length > 0) return dbTenants;
		} catch (err) {
			if (!(err instanceof D1SchemaNotMigratedError)) throw err;
		}
	}

	const list: TenantStore[] = [];
	for (const tenantId of session.ownedTenantIds) {
		const found = memoryTenants.get(tenantId);
		if (found) list.push(found);
	}
	return list;
}

export async function verifySessionOwnsTenant(
	session: VerifiedSession,
	tenantId: string,
	platform?: App.Platform
): Promise<boolean> {
	if (!session.ownedTenantIds.includes(tenantId)) {
		return false;
	}
	const db = platform?.env?.DB;
	if (db && (await checkD1SchemaReady(db))) {
		try {
			const dbOwned = await verifyTenantOwnedInDb(db, tenantId, session.userId);
			if (dbOwned) return true;
			// Allow built-in demo tenants before seed migration if included in signed ownedTenantIds
			if (BUILTIN_TENANTS.some((t) => t.id === tenantId)) {
				return true;
			}
			return false;
		} catch (err) {
			if (!(err instanceof D1SchemaNotMigratedError)) throw err;
		}
	}
	return true;
}

export async function createOwnedTenantStore(
	session: VerifiedSession,
	input: { name: string; nameAr: string; city: string; cityAr: string },
	platform?: App.Platform
): Promise<{ tenant: TenantStore; storageMode: 'cloudflare-d1' | 'server-memory-demo' }> {
	const slug =
		input.name
			.toLowerCase()
			.replace(/[^a-z0-9]+/g, '-')
			.replace(/^-|-$/g, '') || 'store';
	const id = `tenant_${slug}_${crypto.randomUUID().slice(0, 6)}`;
	const tenant: TenantStore = {
		id,
		slug: `${slug}-${id.slice(-6)}`,
		name: input.name.trim(),
		nameAr: input.nameAr.trim() || input.name.trim(),
		city: input.city.trim() || 'Global',
		cityAr: input.cityAr.trim() || 'عالمي',
		plan: 'Atelier',
		currency: 'USD',
		isDemo: false,
		ownerUserId: session.userId
	};

	const db = platform?.env?.DB;
	if (db && (await checkD1SchemaReady(db))) {
		await createTenantInDb(db, session.userId, session.email, tenant);
		return { tenant, storageMode: 'cloudflare-d1' };
	}

	memoryTenants.set(tenant.id, tenant);
	memoryProducts.set(tenant.id, []);
	return { tenant, storageMode: 'server-memory-demo' };
}

export async function listProductsForSession(
	session: VerifiedSession,
	platform?: App.Platform
): Promise<{ products: Product[]; storageMode: 'cloudflare-d1' | 'server-memory-demo' }> {
	const db = platform?.env?.DB;
	if (db && (await checkD1SchemaReady(db))) {
		const products = await listProductsByTenant(db, session.activeTenantId);
		return { products, storageMode: 'cloudflare-d1' };
	}

	return {
		products: memoryProducts.get(session.activeTenantId) ?? [],
		storageMode: 'server-memory-demo'
	};
}

export async function getProductForSession(
	session: VerifiedSession,
	productId: string,
	platform?: App.Platform
): Promise<{ product: Product | null; storageMode: 'cloudflare-d1' | 'server-memory-demo' }> {
	const db = platform?.env?.DB;
	if (db && (await checkD1SchemaReady(db))) {
		const product = await getProductByIdForTenant(db, session.activeTenantId, productId);
		return { product, storageMode: 'cloudflare-d1' };
	}

	const list = memoryProducts.get(session.activeTenantId) ?? [];
	return {
		product: list.find((p) => p.id === productId && p.tenantId === session.activeTenantId) ?? null,
		storageMode: 'server-memory-demo'
	};
}

export async function saveProductForSession(
	session: VerifiedSession,
	product: Product,
	platform?: App.Platform
): Promise<{ product: Product; storageMode: 'cloudflare-d1' | 'server-memory-demo' }> {
	const scopedProduct: Product = {
		...product,
		tenantId: session.activeTenantId
	};

	const db = platform?.env?.DB;
	if (db && (await checkD1SchemaReady(db))) {
		await saveProductForTenant(db, session.activeTenantId, scopedProduct);
		return { product: scopedProduct, storageMode: 'cloudflare-d1' };
	}

	const list = memoryProducts.get(session.activeTenantId) ?? [];
	const idx = list.findIndex(
		(p) => p.id === scopedProduct.id && p.tenantId === session.activeTenantId
	);
	const next =
		idx === -1
			? [scopedProduct, ...list]
			: list.map((p, i) => (i === idx ? scopedProduct : p));
	memoryProducts.set(session.activeTenantId, next);
	return { product: scopedProduct, storageMode: 'server-memory-demo' };
}

export async function deleteProductForSession(
	session: VerifiedSession,
	productId: string,
	platform?: App.Platform
): Promise<{ deleted: boolean; storageMode: 'cloudflare-d1' | 'server-memory-demo' }> {
	const db = platform?.env?.DB;
	if (db && (await checkD1SchemaReady(db))) {
		const deleted = await deleteProductForTenant(db, session.activeTenantId, productId);
		return { deleted, storageMode: 'cloudflare-d1' };
	}

	const list = memoryProducts.get(session.activeTenantId) ?? [];
	const exists = list.some((p) => p.id === productId && p.tenantId === session.activeTenantId);
	if (!exists) return { deleted: false, storageMode: 'server-memory-demo' };
	memoryProducts.set(
		session.activeTenantId,
		list.filter((p) => !(p.id === productId && p.tenantId === session.activeTenantId))
	);
	return { deleted: true, storageMode: 'server-memory-demo' };
}
