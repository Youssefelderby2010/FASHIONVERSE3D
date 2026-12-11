import type { D1DatabaseLike } from '../../../app.d';
import type {
	Model3DAsset,
	Product,
	ProductCategory,
	ProductImage,
	TenantStore,
	TryOnJobStatus
} from '$lib/types/fashion';

/** Store ImageKit's remote file ID in the legacy r2_key column without a D1 migration. */
export function encodeImageStorageKey(image: Pick<ProductImage, 'r2Key' | 'imageKitFileId'>): string {
	return image.imageKitFileId ? `imagekit:${image.imageKitFileId}` : image.r2Key ?? '';
}

/** Read ImageKit IDs while keeping existing R2 keys backward compatible. */
export function decodeImageKitFileId(storageKey: string): string | undefined {
	return storageKey.startsWith('imagekit:') ? storageKey.slice('imagekit:'.length) || undefined : undefined;
}

export class D1SchemaNotMigratedError extends Error {
	constructor(message = 'Cloudflare D1 schema migrations have not been applied yet.') {
		super(message);
		this.name = 'D1SchemaNotMigratedError';
	}
}

function mapSchemaError(err: unknown): never {
	if (
		err instanceof Error &&
		(/no such table/i.test(err.message) || /no such column/i.test(err.message))
	) {
		throw new D1SchemaNotMigratedError();
	}
	throw err;
}

interface TenantRow {
	id: string;
	owner_user_id: string;
	slug: string;
	name: string;
	name_ar: string;
	city: string;
	city_ar: string;
	plan: string;
	currency: string;
	is_demo: number;
}

interface ProductRow {
	id: string;
	tenant_id: string;
	sku: string;
	name: string;
	name_ar: string | null;
	description: string;
	description_ar: string | null;
	price: number;
	discount_price: number | null;
	category: ProductCategory;
	sizes_json: string;
	colors_json: string;
	stock: number;
	experience_type: Product['experienceType'];
	studio_status: Product['studioStatus'];
	views_count: number;
	tryon_count: number;
	is_demo_data: number;
	created_at: string;
	updated_at: string;
}

interface ProductImageRow {
	id: string;
	tenant_id: string;
	product_id: string;
	view_angle: ProductImage['viewAngle'];
	r2_key: string;
	url: string;
	file_name: string;
	mime_type: ProductImage['mimeType'];
	size_bytes: number;
	width: number | null;
	height: number | null;
	is_primary: number;
}

interface ProductModelRow {
	id: string;
	tenant_id: string;
	product_id: string;
	r2_key: string;
	url: string;
	file_name: string;
	format: Model3DAsset['format'];
	poly_count: number | null;
	size_bytes: number;
	ready: number;
}

export async function listTenantsForOwner(
	db: D1DatabaseLike,
	ownerUserId: string
): Promise<TenantStore[]> {
	try {
		const res = await db
			.prepare(
				'SELECT id, owner_user_id, slug, name, name_ar, city, city_ar, plan, currency, is_demo FROM tenants WHERE owner_user_id = ? ORDER BY created_at DESC'
			)
			.bind(ownerUserId)
			.all<TenantRow>();

		return (res.results ?? []).map((r) => ({
			id: r.id,
			ownerUserId: r.owner_user_id,
			slug: r.slug,
			name: r.name,
			nameAr: r.name_ar,
			city: r.city,
			cityAr: r.city_ar,
			plan: r.plan === 'Enterprise' ? 'Enterprise' : 'Atelier',
			currency: r.currency || 'USD',
			isDemo: Boolean(r.is_demo)
		}));
	} catch (err) {
		return mapSchemaError(err);
	}
}

export async function createTenantInDb(
	db: D1DatabaseLike,
	ownerUserId: string,
	ownerEmail: string,
	tenant: TenantStore
): Promise<void> {
	try {
		await db
			.prepare(
				`INSERT INTO tenants (id, owner_user_id, owner_email, slug, name, name_ar, city, city_ar, plan, currency, is_demo)
				 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
			)
			.bind(
				tenant.id,
				ownerUserId,
				ownerEmail,
				tenant.slug,
				tenant.name,
				tenant.nameAr,
				tenant.city,
				tenant.cityAr,
				tenant.plan,
				tenant.currency,
				tenant.isDemo ? 1 : 0
			)
			.run();
	} catch (err) {
		mapSchemaError(err);
	}
}

export async function verifyTenantOwnedInDb(
	db: D1DatabaseLike,
	tenantId: string,
	ownerUserId: string
): Promise<boolean> {
	try {
		const row = await db
			.prepare('SELECT id FROM tenants WHERE id = ? AND owner_user_id = ?')
			.bind(tenantId, ownerUserId)
			.first<{ id: string }>();
		return Boolean(row?.id);
	} catch (err) {
		return mapSchemaError(err);
	}
}

export async function listProductsByTenant(
	db: D1DatabaseLike,
	tenantId: string
): Promise<Product[]> {
	try {
		const [prodRes, imgRes, modelRes] = await Promise.all([
			db
				.prepare('SELECT * FROM products WHERE tenant_id = ? ORDER BY created_at DESC')
				.bind(tenantId)
				.all<ProductRow>(),
			db
				.prepare('SELECT * FROM product_images WHERE tenant_id = ?')
				.bind(tenantId)
				.all<ProductImageRow>(),
			db
				.prepare('SELECT * FROM product_models_3d WHERE tenant_id = ?')
				.bind(tenantId)
				.all<ProductModelRow>()
		]);

		const imagesByProd = new Map<string, ProductImage[]>();
		for (const row of imgRes.results ?? []) {
			const list = imagesByProd.get(row.product_id) ?? [];
			const imageKitFileId = decodeImageKitFileId(row.r2_key);
			list.push({
				id: row.id,
				viewAngle: row.view_angle,
				url: row.url,
				...(imageKitFileId ? { imageKitFileId } : { r2Key: row.r2_key || undefined }),
				fileName: row.file_name,
				mimeType: row.mime_type,
				sizeBytes: row.size_bytes,
				width: row.width ?? undefined,
				height: row.height ?? undefined,
				isPrimary: Boolean(row.is_primary),
				storageKind: imageKitFileId ? 'imagekit' : row.r2_key ? 'r2' : 'static'
			});
			imagesByProd.set(row.product_id, list);
		}

		const modelByProd = new Map<string, Model3DAsset>();
		for (const row of modelRes.results ?? []) {
			modelByProd.set(row.product_id, {
				id: row.id,
				fileName: row.file_name,
				url: row.url,
				r2Key: row.r2_key || undefined,
				format: row.format,
				polyCount: row.poly_count ?? undefined,
				sizeBytes: row.size_bytes,
				ready: Boolean(row.ready),
				storageKind: row.r2_key ? 'r2' : 'static'
			});
		}

		return (prodRes.results ?? []).map((p) => ({
			id: p.id,
			tenantId: p.tenant_id,
			sku: p.sku,
			name: p.name,
			nameAr: p.name_ar ?? p.name,
			description: p.description,
			descriptionAr: p.description_ar ?? p.description,
			price: p.price,
			discountPrice: p.discount_price,
			category: p.category,
			sizes: JSON.parse(p.sizes_json || '[]'),
			colors: JSON.parse(p.colors_json || '[]'),
			stock: p.stock,
			images: imagesByProd.get(p.id) ?? [],
			model3D: modelByProd.get(p.id) ?? null,
			experienceType: p.experience_type,
			studioStatus: p.studio_status,
			viewsCount: p.views_count,
			tryOnCount: p.tryon_count,
			isDemoData: Boolean(p.is_demo_data),
			createdAt: p.created_at,
			updatedAt: p.updated_at
		}));
	} catch (err) {
		return mapSchemaError(err);
	}
}

export async function getProductByIdForTenant(
	db: D1DatabaseLike,
	tenantId: string,
	productId: string
): Promise<Product | null> {
	const products = await listProductsByTenant(db, tenantId);
	return products.find((p) => p.id === productId && p.tenantId === tenantId) ?? null;
}

export async function saveProductForTenant(
	db: D1DatabaseLike,
	tenantId: string,
	product: Product
): Promise<void> {
	try {
		const statements = [
			db
				.prepare(
					`INSERT INTO products (
						id, tenant_id, sku, name, name_ar, description, description_ar,
						price, discount_price, category, sizes_json, colors_json, stock,
						experience_type, studio_status, views_count, tryon_count, is_demo_data,
						created_at, updated_at
					) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
					ON CONFLICT(id) DO UPDATE SET
						name = excluded.name,
						name_ar = excluded.name_ar,
						description = excluded.description,
						description_ar = excluded.description_ar,
						price = excluded.price,
						discount_price = excluded.discount_price,
						category = excluded.category,
						sizes_json = excluded.sizes_json,
						colors_json = excluded.colors_json,
						stock = excluded.stock,
						experience_type = excluded.experience_type,
						studio_status = excluded.studio_status,
						updated_at = excluded.updated_at
					WHERE products.tenant_id = excluded.tenant_id`
				)
				.bind(
					product.id,
					tenantId,
					product.sku,
					product.name,
					product.nameAr,
					product.description,
					product.descriptionAr,
					product.price,
					product.discountPrice,
					product.category,
					JSON.stringify(product.sizes),
					JSON.stringify(product.colors),
					product.stock,
					product.experienceType,
					product.studioStatus,
					product.viewsCount,
					product.tryOnCount,
					product.isDemoData ? 1 : 0,
					product.createdAt,
					product.updatedAt
				),
			db
				.prepare('DELETE FROM product_images WHERE tenant_id = ? AND product_id = ?')
				.bind(tenantId, product.id),
			db
				.prepare('DELETE FROM product_models_3d WHERE tenant_id = ? AND product_id = ?')
				.bind(tenantId, product.id)
		];

		for (const img of product.images) {
			statements.push(
				db
					.prepare(
						`INSERT INTO product_images (
							id, tenant_id, product_id, view_angle, r2_key, url, file_name,
							mime_type, size_bytes, width, height, is_primary
						) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
					)
					.bind(
						img.id,
						tenantId,
						product.id,
						img.viewAngle,
						encodeImageStorageKey(img),
						img.url,
						img.fileName,
						img.mimeType,
						img.sizeBytes,
						img.width ?? null,
						img.height ?? null,
						img.isPrimary ? 1 : 0
					)
			);
		}

		if (product.model3D) {
			statements.push(
				db
					.prepare(
						`INSERT INTO product_models_3d (
							id, tenant_id, product_id, r2_key, url, file_name, format,
							poly_count, size_bytes, ready
						) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
					)
					.bind(
						product.model3D.id,
						tenantId,
						product.id,
						product.model3D.r2Key ?? '',
						product.model3D.url,
						product.model3D.fileName,
						product.model3D.format,
						product.model3D.polyCount ?? null,
						product.model3D.sizeBytes,
						product.model3D.ready ? 1 : 0
					)
			);
		}

		await db.batch(statements);
	} catch (err) {
		mapSchemaError(err);
	}
}

export async function deleteProductForTenant(
	db: D1DatabaseLike,
	tenantId: string,
	productId: string
): Promise<boolean> {
	try {
		const existing = await db
			.prepare('SELECT id FROM products WHERE id = ? AND tenant_id = ?')
			.bind(productId, tenantId)
			.first<{ id: string }>();
		if (!existing) return false;

		await db
			.prepare('DELETE FROM products WHERE id = ? AND tenant_id = ?')
			.bind(productId, tenantId)
			.run();
		return true;
	} catch (err) {
		return mapSchemaError(err);
	}
}

export async function recordTryOnJobInDb(
	db: D1DatabaseLike,
	job: {
		id: string;
		tenantId: string;
		productId: string;
		status: TryOnJobStatus;
		provider: string;
		consentGranted: boolean;
		errorMessage?: string;
		resultUrl?: string;
	}
): Promise<void> {
	try {
		await db
			.prepare(
				`INSERT INTO tryon_jobs (id, tenant_id, product_id, status, provider, consent_granted, error_message, result_url)
				 VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
			)
			.bind(
				job.id,
				job.tenantId,
				job.productId,
				job.status,
				job.provider,
				job.consentGranted ? 1 : 0,
				job.errorMessage ?? null,
				job.resultUrl ?? null
			)
			.run();
	} catch (err) {
		mapSchemaError(err);
	}
}
