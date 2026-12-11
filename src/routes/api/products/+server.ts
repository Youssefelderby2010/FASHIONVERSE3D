import { json, type RequestHandler } from '@sveltejs/kit';
import type { Product } from '$lib/types/fashion';
import {
	listProductsForSession,
	saveProductForSession,
	validateIncomingProductPayload,
	verifySessionOwnsTenant
} from '$lib/server/serverStore';

function hasForbiddenHeaderMismatch(request: Request, activeTenantId: string): boolean {
	const headerTenant = request.headers.get('x-tenant-id')?.trim();
	return Boolean(headerTenant && headerTenant !== activeTenantId);
}

export const GET: RequestHandler = async ({ locals, platform, request }) => {
	if (!locals.session) {
		return json({ error: 'Authentication required.' }, { status: 401 });
	}
	if (hasForbiddenHeaderMismatch(request, locals.session.activeTenantId)) {
		return json(
			{ error: 'Cross-tenant header mismatch denied. Server session governs tenant isolation.' },
			{ status: 403 }
		);
	}
	const owns = await verifySessionOwnsTenant(locals.session, locals.session.activeTenantId, platform);
	if (!owns) {
		return json({ error: 'Store ownership verification failed.' }, { status: 403 });
	}

	const { products, storageMode } = await listProductsForSession(locals.session, platform);
	return json({
		tenantId: locals.session.activeTenantId,
		storageMode,
		products
	});
};

export const POST: RequestHandler = async ({ locals, platform, request }) => {
	if (!locals.session) {
		return json({ error: 'Authentication required.' }, { status: 401 });
	}
	if (hasForbiddenHeaderMismatch(request, locals.session.activeTenantId)) {
		return json(
			{ error: 'Cross-tenant header mismatch denied.' },
			{ status: 403 }
		);
	}
	const owns = await verifySessionOwnsTenant(locals.session, locals.session.activeTenantId, platform);
	if (!owns) {
		return json({ error: 'Store ownership verification failed.' }, { status: 403 });
	}

	let body: Partial<Product>;
	try {
		body = await request.json();
	} catch {
		return json({ error: 'Invalid JSON payload.' }, { status: 400 });
	}

	if (body.tenantId && body.tenantId !== locals.session.activeTenantId) {
		return json({ error: 'Forbidden: cannot write products into another tenant.' }, { status: 403 });
	}

	const checked = validateIncomingProductPayload(body);
	if (!checked.ok) {
		return json({ error: checked.error }, { status: 400 });
	}

	const now = new Date().toISOString();
	const product: Product = {
		id: body.id && /^[a-zA-Z0-9_-]{4,64}$/.test(body.id) ? body.id : `prod_${crypto.randomUUID().slice(0, 8)}`,
		tenantId: locals.session.activeTenantId,
		sku: body.sku?.trim() || `FV-${Math.floor(1000 + Math.random() * 9000)}`,
		name: body.name!.trim(),
		nameAr: body.nameAr?.trim() || body.name!.trim(),
		description: body.description?.trim() || body.name!.trim(),
		descriptionAr: body.descriptionAr?.trim() || body.description?.trim() || body.name!.trim(),
		price: body.price!,
		discountPrice: body.discountPrice ?? null,
		category: body.category!,
		sizes: Array.isArray(body.sizes) && body.sizes.length > 0 ? body.sizes : ['M'],
		colors: Array.isArray(body.colors) && body.colors.length > 0 ? body.colors : [],
		stock: body.stock!,
		images: body.images!,
		model3D: body.model3D ?? null,
		experienceType: body.experienceType ?? 'both',
		studioStatus: body.model3D ? 'published' : (body.studioStatus ?? 'ready_for_api'),
		viewsCount: 0,
		tryOnCount: 0,
		isDemoData: false,
		createdAt: now,
		updatedAt: now
	};

	const result = await saveProductForSession(locals.session, product, platform);
	return json(result, { status: 201 });
};
