import { json, type RequestHandler } from '@sveltejs/kit';
import type { Product } from '$lib/types/fashion';
import {
	deleteProductForSession,
	getProductForSession,
	saveProductForSession,
	validateIncomingProductPayload,
	verifySessionOwnsTenant
} from '$lib/server/serverStore';

export const GET: RequestHandler = async ({ locals, params, platform }) => {
	if (!locals.session) {
		return json({ error: 'Authentication required.' }, { status: 401 });
	}
	const owns = await verifySessionOwnsTenant(locals.session, locals.session.activeTenantId, platform);
	if (!owns) {
		return json({ error: 'Forbidden.' }, { status: 403 });
	}

	const productId = params.id ?? '';
	const { product, storageMode } = await getProductForSession(locals.session, productId, platform);
	if (!product) {
		return json({ error: 'Product not found in active storefront.' }, { status: 404 });
	}
	return json({ product, storageMode });
};

export const PUT: RequestHandler = async ({ locals, params, platform, request }) => {
	if (!locals.session) {
		return json({ error: 'Authentication required.' }, { status: 401 });
	}
	const owns = await verifySessionOwnsTenant(locals.session, locals.session.activeTenantId, platform);
	if (!owns) {
		return json({ error: 'Forbidden.' }, { status: 403 });
	}

	const productId = params.id ?? '';
	const existing = await getProductForSession(locals.session, productId, platform);
	if (!existing.product) {
		return json({ error: 'Product not found in active storefront.' }, { status: 404 });
	}

	let patch: Partial<Product>;
	try {
		patch = await request.json();
	} catch {
		return json({ error: 'Invalid JSON payload.' }, { status: 400 });
	}

	if (patch.tenantId && patch.tenantId !== locals.session.activeTenantId) {
		return json({ error: 'Forbidden: cross-tenant modification blocked.' }, { status: 403 });
	}

	const merged: Product = {
		...existing.product,
		...patch,
		id: existing.product.id,
		tenantId: locals.session.activeTenantId,
		updatedAt: new Date().toISOString()
	};

	const checked = validateIncomingProductPayload(merged);
	if (!checked.ok) {
		return json({ error: checked.error }, { status: 400 });
	}

	const saved = await saveProductForSession(locals.session, merged, platform);
	return json(saved);
};

export const DELETE: RequestHandler = async ({ locals, params, platform }) => {
	if (!locals.session) {
		return json({ error: 'Authentication required.' }, { status: 401 });
	}
	const owns = await verifySessionOwnsTenant(locals.session, locals.session.activeTenantId, platform);
	if (!owns) {
		return json({ error: 'Forbidden.' }, { status: 403 });
	}

	const productId = params.id ?? '';
	const result = await deleteProductForSession(locals.session, productId, platform);
	if (!result.deleted) {
		return json({ error: 'Product not found in active storefront.' }, { status: 404 });
	}
	return json({ deleted: true, id: productId, storageMode: result.storageMode });
};
