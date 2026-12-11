import type { RequestEvent } from '@sveltejs/kit';
import type { TenantStore } from '$lib/types/fashion';
import type { VerifiedSession } from '../../app.d';

export const SESSION_COOKIE_NAME = 'fv3d_session';
const SESSION_TTL_SECONDS = 60 * 60 * 24; // 24 hours

export interface DemoAccountProfile {
	accountKey: 'noir_owner' | 'qaf_owner' | 'multi_demo';
	userId: string;
	email: string;
	displayName: string;
	ownedTenantIds: string[];
	defaultTenantId: string;
}

export const DEMO_ACCOUNTS: Record<DemoAccountProfile['accountKey'], DemoAccountProfile> = {
	noir_owner: {
		accountKey: 'noir_owner',
		userId: 'usr_noir_01',
		email: 'atelier@noir-milan.example',
		displayName: 'Noir Atelier Merchant',
		ownedTenantIds: ['tenant_noir_atelier'],
		defaultTenantId: 'tenant_noir_atelier'
	},
	qaf_owner: {
		accountKey: 'qaf_owner',
		userId: 'usr_qaf_01',
		email: 'studio@qaf-riyadh.example',
		displayName: 'Qaf Studio Merchant',
		ownedTenantIds: ['tenant_riyadh_studio'],
		defaultTenantId: 'tenant_riyadh_studio'
	},
	multi_demo: {
		accountKey: 'multi_demo',
		userId: 'usr_demo_admin',
		email: 'demo@fashionverse.example',
		displayName: 'FashionVerse Multi-Store Operator',
		ownedTenantIds: ['tenant_noir_atelier', 'tenant_riyadh_studio'],
		defaultTenantId: 'tenant_noir_atelier'
	}
};

export const BUILTIN_TENANTS: TenantStore[] = [
	{
		id: 'tenant_noir_atelier',
		slug: 'noir-atelier',
		name: 'Noir Atelier Milan',
		nameAr: 'نوار أتيليه ميلان',
		city: 'Milan',
		cityAr: 'ميلانو',
		plan: 'Enterprise',
		currency: 'USD',
		isDemo: true,
		ownerUserId: 'usr_noir_01'
	},
	{
		id: 'tenant_riyadh_studio',
		slug: 'riyadh-minimal',
		name: 'Qaf Minimal Studio',
		nameAr: 'استوديو قاف للأزياء',
		city: 'Riyadh',
		cityAr: 'الرياض',
		plan: 'Atelier',
		currency: 'USD',
		isDemo: true,
		ownerUserId: 'usr_qaf_01'
	}
];

const GLOBAL_KEY_SLOT = '__fv3d_ephemeral_session_secret__';

function getSigningSecret(platform?: App.Platform, secretOverride?: string): string {
	if (secretOverride) return secretOverride;
	const envSecret = platform?.env?.SESSION_SECRET || process.env.SESSION_SECRET;
	if (envSecret && envSecret.length >= 16) {
		return envSecret;
	}
	const g = globalThis as unknown as Record<string, string | undefined>;
	if (!g[GLOBAL_KEY_SLOT]) {
		const bytes = new Uint8Array(32);
		crypto.getRandomValues(bytes);
		g[GLOBAL_KEY_SLOT] = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
	}
	return g[GLOBAL_KEY_SLOT]!;
}

function toBase64Url(bytes: Uint8Array): string {
	let binary = '';
	for (let i = 0; i < bytes.length; i++) {
		binary += String.fromCharCode(bytes[i]);
	}
	return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function fromBase64Url(input: string): Uint8Array | null {
	try {
		const padded = input.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((input.length + 3) % 4);
		const binary = atob(padded);
		const out = new Uint8Array(binary.length);
		for (let i = 0; i < binary.length; i++) {
			out[i] = binary.charCodeAt(i);
		}
		return out;
	} catch {
		return null;
	}
}

async function importHmacKey(secret: string): Promise<CryptoKey> {
	const raw = new TextEncoder().encode(secret);
	return crypto.subtle.importKey('raw', raw, { name: 'HMAC', hash: 'SHA-256' }, false, [
		'sign',
		'verify'
	]);
}

function constantTimeEquals(a: Uint8Array, b: Uint8Array): boolean {
	if (a.length !== b.length) return false;
	let diff = 0;
	for (let i = 0; i < a.length; i++) {
		diff |= a[i] ^ b[i];
	}
	return diff === 0;
}

export async function signSessionToken(
	session: Omit<VerifiedSession, 'iat' | 'exp'>,
	platform?: App.Platform,
	secretOverride?: string,
	ttlSeconds = SESSION_TTL_SECONDS
): Promise<string> {
	const now = Math.floor(Date.now() / 1000);
	const fullPayload: VerifiedSession = {
		...session,
		iat: now,
		exp: now + ttlSeconds
	};
	const payloadBytes = new TextEncoder().encode(JSON.stringify(fullPayload));
	const payloadB64 = toBase64Url(payloadBytes);
	const key = await importHmacKey(getSigningSecret(platform, secretOverride));
	const sigBuffer = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(payloadB64));
	const sigB64 = toBase64Url(new Uint8Array(sigBuffer));
	return `${payloadB64}.${sigB64}`;
}

export async function verifySessionToken(
	token: string | undefined | null,
	platform?: App.Platform,
	secretOverride?: string
): Promise<VerifiedSession | null> {
	if (!token) return null;
	const parts = token.split('.');
	if (parts.length !== 2) return null;
	const [payloadB64, sigB64] = parts;
	if (!payloadB64 || !sigB64) return null;

	const sigBytes = fromBase64Url(sigB64);
	const payloadBytes = fromBase64Url(payloadB64);
	if (!sigBytes || !payloadBytes) return null;

	const key = await importHmacKey(getSigningSecret(platform, secretOverride));
	const expectedSigBuffer = await crypto.subtle.sign(
		'HMAC',
		key,
		new TextEncoder().encode(payloadB64)
	);
	const expectedSigBytes = new Uint8Array(expectedSigBuffer);
	if (!constantTimeEquals(sigBytes, expectedSigBytes)) {
		return null;
	}

	try {
		const parsed = JSON.parse(new TextDecoder().decode(payloadBytes)) as VerifiedSession;
		const now = Math.floor(Date.now() / 1000);
		if (
			!parsed ||
			typeof parsed.userId !== 'string' ||
			typeof parsed.activeTenantId !== 'string' ||
			!Array.isArray(parsed.ownedTenantIds) ||
			!parsed.ownedTenantIds.includes(parsed.activeTenantId) ||
			typeof parsed.exp !== 'number' ||
			parsed.exp <= now
		) {
			return null;
		}
		return parsed;
	} catch {
		return null;
	}
}

export function isHttpsRequest(event: Pick<RequestEvent, 'url' | 'request'>): boolean {
	if (event.url.protocol === 'https:') return true;
	const forwarded = event.request.headers.get('x-forwarded-proto');
	return forwarded === 'https';
}

export function setSessionCookie(
	event: Pick<RequestEvent, 'cookies' | 'url' | 'request'>,
	token: string
): void {
	event.cookies.set(SESSION_COOKIE_NAME, token, {
		path: '/',
		httpOnly: true,
		sameSite: 'lax',
		secure: isHttpsRequest(event),
		maxAge: SESSION_TTL_SECONDS
	});
}

export function clearSessionCookie(event: Pick<RequestEvent, 'cookies' | 'url' | 'request'>): void {
	event.cookies.delete(SESSION_COOKIE_NAME, {
		path: '/',
		httpOnly: true,
		sameSite: 'lax',
		secure: isHttpsRequest(event)
	});
}

export function isTenantOwnedBySession(
	session: VerifiedSession | null | undefined,
	tenantId: string
): boolean {
	if (!session || !tenantId) return false;
	return session.ownedTenantIds.includes(tenantId);
}
