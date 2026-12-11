import test from 'node:test';
import assert from 'node:assert/strict';
import {
	DEMO_ACCOUNTS,
	isTenantOwnedBySession,
	signSessionToken,
	verifySessionToken
} from '$lib/server/auth';
import {
	buildTenantR2Key,
	isR2KeyAuthorizedForTenants
} from '$lib/server/cloudflare';
import {
	D1SchemaNotMigratedError,
	decodeImageKitFileId,
	encodeImageStorageKey,
	listProductsByTenant
} from '$lib/server/repositories/productsRepo';
import type { D1DatabaseLike } from '../src/app.d';

const TEST_SECRET = 'test-secret-key-with-more-than-32-chars!!';

test('HMAC-SHA256 session tokens sign, verify, and reject tampering/expiry', async () => {
	const token = await signSessionToken(
		{
			userId: DEMO_ACCOUNTS.noir_owner.userId,
			email: DEMO_ACCOUNTS.noir_owner.email,
			displayName: DEMO_ACCOUNTS.noir_owner.displayName,
			ownedTenantIds: [...DEMO_ACCOUNTS.noir_owner.ownedTenantIds],
			activeTenantId: 'tenant_noir_atelier'
		},
		undefined,
		TEST_SECRET
	);

	const verified = await verifySessionToken(token, undefined, TEST_SECRET);
	assert.ok(verified);
	assert.equal(verified.userId, DEMO_ACCOUNTS.noir_owner.userId);
	assert.equal(verified.activeTenantId, 'tenant_noir_atelier');
	assert.equal(isTenantOwnedBySession(verified, 'tenant_noir_atelier'), true);
	assert.equal(isTenantOwnedBySession(verified, 'tenant_riyadh_studio'), false);

	// Tamper payload bytes (change tenantId without resigning)
	const [payloadB64, sigB64] = token.split('.');
	const decoded = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8'));
	decoded.activeTenantId = 'tenant_riyadh_studio';
	decoded.ownedTenantIds.push('tenant_riyadh_studio');
	const forgedPayloadB64 = Buffer.from(JSON.stringify(decoded)).toString('base64url');
	const tampered = await verifySessionToken(`${forgedPayloadB64}.${sigB64}`, undefined, TEST_SECRET);
	assert.equal(tampered, null);

	// Expired token must fail verification
	const expiredToken = await signSessionToken(
		{
			userId: DEMO_ACCOUNTS.noir_owner.userId,
			email: DEMO_ACCOUNTS.noir_owner.email,
			displayName: DEMO_ACCOUNTS.noir_owner.displayName,
			ownedTenantIds: [...DEMO_ACCOUNTS.noir_owner.ownedTenantIds],
			activeTenantId: 'tenant_noir_atelier'
		},
		undefined,
		TEST_SECRET,
		-10
	);
	const expiredResult = await verifySessionToken(expiredToken, undefined, TEST_SECRET);
	assert.equal(expiredResult, null);
});

test('R2 tenant key scoping rejects cross-tenant keys and path traversal', () => {
	const key = buildTenantR2Key('tenant_noir_atelier', 'prod_01', 'coat front.jpg');
	assert.ok(key.startsWith('tenants/tenant_noir_atelier/products/prod_01/'));
	assert.equal(isR2KeyAuthorizedForTenants(key, ['tenant_noir_atelier']), true);
	assert.equal(isR2KeyAuthorizedForTenants(key, ['tenant_riyadh_studio']), false);
	assert.equal(
		isR2KeyAuthorizedForTenants(
			'tenants/tenant_noir_atelier/../tenant_riyadh_studio/secret.jpg',
			['tenant_noir_atelier']
		),
		false
	);
});

test('D1 repository surfaces unmigrated schema cleanly without running auto-DDL', async () => {
	const mockUnmigratedDb: D1DatabaseLike = {
		prepare() {
			return {
				bind() {
					return this;
				},
				async first() {
					throw new Error('no such table: products');
				},
				async run() {
					throw new Error('no such table: products');
				},
				async all() {
					throw new Error('no such table: products');
				}
			};
		},
		async batch() {
			throw new Error('no such table: products');
		}
	};

	await assert.rejects(
		() => listProductsByTenant(mockUnmigratedDb, 'tenant_noir_atelier'),
		(err) => err instanceof D1SchemaNotMigratedError
	);
});


test('ImageKit file IDs survive D1 persistence using the legacy storage-key column', () => {
	assert.equal(encodeImageStorageKey({ imageKitFileId: 'ik_file_123' }), 'imagekit:ik_file_123');
	assert.equal(decodeImageKitFileId('imagekit:ik_file_123'), 'ik_file_123');
	assert.equal(decodeImageKitFileId('tenants/store/products/item/front.jpg'), undefined);
	assert.equal(encodeImageStorageKey({ r2Key: 'tenants/store/products/item/front.jpg' }), 'tenants/store/products/item/front.jpg');
	assert.equal(decodeImageKitFileId('imagekit:'), undefined);
});
