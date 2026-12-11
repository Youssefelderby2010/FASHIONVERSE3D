import { json, type RequestHandler } from '@sveltejs/kit';
import {
	BUILTIN_TENANTS,
	DEMO_ACCOUNTS,
	clearSessionCookie,
	setSessionCookie,
	signSessionToken,
	type DemoAccountProfile
} from '$lib/server/auth';
import {
	createOwnedTenantStore,
	listOwnedTenantsForSession,
	verifySessionOwnsTenant
} from '$lib/server/serverStore';

export const GET: RequestHandler = async ({ locals, platform }) => {
	const session = locals.session;
	if (!session) {
		return json({
			authenticated: false,
			session: null,
			tenants: [],
			publicDemoTenants: BUILTIN_TENANTS
		});
	}

	const tenants = await listOwnedTenantsForSession(session, platform);
	return json({
		authenticated: true,
		session: {
			authenticated: true,
			userId: session.userId,
			email: session.email,
			displayName: session.displayName,
			ownedTenantIds: session.ownedTenantIds,
			activeTenantId: session.activeTenantId
		},
		tenants
	});
};

export const POST: RequestHandler = async (event) => {
	const { request, locals, platform } = event;

	let body: {
		action?: 'login_demo' | 'switch_tenant' | 'create_tenant' | 'logout';
		accountKey?: DemoAccountProfile['accountKey'];
		tenantId?: string;
		name?: string;
		nameAr?: string;
		city?: string;
		cityAr?: string;
	};
	try {
		body = await request.json();
	} catch {
		return json({ error: 'Invalid JSON request body.' }, { status: 400 });
	}

	if (body.action === 'logout') {
		clearSessionCookie(event);
		return json({ authenticated: false, session: null, tenants: [] });
	}

	if (body.action === 'login_demo') {
		const accountKey = body.accountKey ?? 'noir_owner';
		const profile = DEMO_ACCOUNTS[accountKey];
		if (!profile) {
			return json({ error: 'Unknown demo merchant account.' }, { status: 400 });
		}

		const nextSession = {
			userId: profile.userId,
			email: profile.email,
			displayName: profile.displayName,
			ownedTenantIds: [...profile.ownedTenantIds],
			activeTenantId: profile.defaultTenantId
		};
		const token = await signSessionToken(nextSession, platform);
		setSessionCookie(event, token);

		const tenants = await listOwnedTenantsForSession(
			{ ...nextSession, iat: 0, exp: Number.MAX_SAFE_INTEGER },
			platform
		);

		return json({
			authenticated: true,
			session: { authenticated: true, ...nextSession },
			tenants
		});
	}

	if (!locals.session) {
		return json(
			{
				error: 'Authentication required. Sign in to manage merchant storefronts.',
				errorAr: 'يلزم تسجيل الدخول لإدارة المتاجر.'
			},
			{ status: 401 }
		);
	}

	if (body.action === 'switch_tenant') {
		const targetTenantId = body.tenantId?.trim() ?? '';
		if (!targetTenantId) {
			return json({ error: 'Target tenantId is required.' }, { status: 400 });
		}

		const owns = await verifySessionOwnsTenant(locals.session, targetTenantId, platform);
		if (!owns) {
			return json(
				{
					error: 'Forbidden: authenticated user does not own the requested storefront.',
					errorAr: 'غير مصرح بالوصول إلى هذا المتجر.'
				},
				{ status: 403 }
			);
		}

		const updatedSession = {
			userId: locals.session.userId,
			email: locals.session.email,
			displayName: locals.session.displayName,
			ownedTenantIds: locals.session.ownedTenantIds,
			activeTenantId: targetTenantId
		};
		const token = await signSessionToken(updatedSession, platform);
		setSessionCookie(event, token);

		const tenants = await listOwnedTenantsForSession(
			{ ...updatedSession, iat: 0, exp: Number.MAX_SAFE_INTEGER },
			platform
		);
		return json({
			authenticated: true,
			session: { authenticated: true, ...updatedSession },
			tenants
		});
	}

	if (body.action === 'create_tenant') {
		const name = body.name?.trim() ?? '';
		if (!name || name.length > 80) {
			return json({ error: 'Storefront name (1-80 chars) is required.' }, { status: 400 });
		}

		const { tenant, storageMode } = await createOwnedTenantStore(
			locals.session,
			{
				name,
				nameAr: body.nameAr?.trim() || name,
				city: body.city?.trim() || 'Global',
				cityAr: body.cityAr?.trim() || 'عالمي'
			},
			platform
		);

		const updatedSession = {
			userId: locals.session.userId,
			email: locals.session.email,
			displayName: locals.session.displayName,
			ownedTenantIds: [...locals.session.ownedTenantIds, tenant.id],
			activeTenantId: tenant.id
		};
		const token = await signSessionToken(updatedSession, platform);
		setSessionCookie(event, token);

		const tenants = await listOwnedTenantsForSession(
			{ ...updatedSession, iat: 0, exp: Number.MAX_SAFE_INTEGER },
			platform
		);

		return json(
			{
				authenticated: true,
				storageMode,
				tenant,
				session: { authenticated: true, ...updatedSession },
				tenants
			},
			{ status: 201 }
		);
	}

	return json({ error: 'Unsupported session action.' }, { status: 400 });
};
