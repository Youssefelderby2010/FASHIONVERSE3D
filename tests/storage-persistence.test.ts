import test from 'node:test';
import assert from 'node:assert/strict';
import type { Product } from '$lib/types/fashion';
import {
	StorageQuotaError,
	getMediaRecord,
	saveMediaRecord
} from '$lib/services/mediaDb';
import {
	saveTenantProducts,
	serializeProductsForLocalStorage
} from '$lib/services/storage';

function makeSampleProduct(overrides: Partial<Product> = {}): Product {
	return {
		id: 'prod_test_1',
		tenantId: 'tenant_noir_atelier',
		sku: 'TST-001',
		name: 'Test Atelier Coat',
		nameAr: 'معطف اختبار',
		description: 'Test wool coat',
		descriptionAr: 'معطف صوف',
		price: 450,
		discountPrice: null,
		category: 'women',
		sizes: ['M'],
		colors: [{ id: 'c1', name: 'Black', nameAr: 'أسود', hex: '#111111' }],
		stock: 5,
		images: [
			{
				id: 'img_1',
				mediaId: 'med_abc123',
				viewAngle: 'front',
				url: 'blob:http://localhost:3000/fake-object-url',
				fileName: 'front.jpg',
				mimeType: 'image/jpeg',
				sizeBytes: 2048,
				isPrimary: true,
				storageKind: 'indexeddb'
			}
		],
		model3D: {
			id: 'm3d_1',
			mediaId: 'med3d_xyz789',
			fileName: 'coat.glb',
			url: 'blob:http://localhost:3000/fake-glb-url',
			format: 'glb',
			sizeBytes: 64000,
			storageKind: 'indexeddb',
			ready: true
		},
		experienceType: 'both',
		studioStatus: 'published',
		viewsCount: 0,
		tryOnCount: 0,
		isDemoData: false,
		createdAt: '2026-12-01T00:00:00Z',
		updatedAt: '2026-12-01T00:00:00Z',
		...overrides
	};
}

test('serializeProductsForLocalStorage converts ephemeral blob URLs to idb:// references and blocks Base64 data URLs', () => {
	const clean = serializeProductsForLocalStorage([makeSampleProduct()]);
	assert.equal(clean[0].images[0].url, 'idb://med_abc123');
	assert.equal(clean[0].model3D?.url, 'idb://med3d_xyz789');

	const withBase64 = makeSampleProduct({
		images: [
			{
				id: 'img_b64',
				viewAngle: 'front',
				url: 'data:image/jpeg;base64,/9j/4AAQ',
				fileName: 'bad.jpg',
				mimeType: 'image/jpeg',
				sizeBytes: 128,
				isPrimary: true
			}
		]
	});

	assert.throws(
		() => serializeProductsForLocalStorage([withBase64]),
		(err) => err instanceof StorageQuotaError
	);
});

test('saveTenantProducts throws StorageQuotaError instead of silently ignoring QuotaExceededError', () => {
	const quotaStorage = {
		length: 0,
		clear() {},
		getItem() {
			return null;
		},
		key() {
			return null;
		},
		removeItem() {},
		setItem() {
			const err = new Error('QuotaExceededError: storage is full');
			err.name = 'QuotaExceededError';
			throw err;
		}
	} as unknown as Storage;

	assert.throws(
		() => saveTenantProducts('tenant_noir_atelier', [makeSampleProduct()], quotaStorage),
		(err) => err instanceof StorageQuotaError
	);
});

test('IndexedDB media helper persists blobs with tenant isolation and surfaces QuotaExceededError', async () => {
	const records = new Map<string, unknown>();

	function createMockFactory(simulateQuotaExceeded = false): IDBFactory {
		return {
			open() {
				const openReq: Record<string, unknown> = {
					result: null,
					error: null,
					onupgradeneeded: null,
					onsuccess: null,
					onerror: null
				};
				const fakeDb = {
					objectStoreNames: { contains: () => true },
					createObjectStore: () => ({ createIndex: () => {} }),
					close() {},
					transaction() {
						const tx: Record<string, unknown> = {
							error: null,
							oncomplete: null,
							onerror: null,
							onabort: null,
							objectStore() {
								return {
									put(rec: { id: string }) {
										const req: Record<string, unknown> = {
											error: null,
											onsuccess: null,
											onerror: null
										};
										queueMicrotask(() => {
											if (simulateQuotaExceeded) {
												const qErr = new Error('QuotaExceededError');
												qErr.name = 'QuotaExceededError';
												req.error = qErr;
												tx.error = qErr;
												(req.onerror as (() => void) | null)?.();
											} else {
												records.set(rec.id, rec);
												(req.onsuccess as (() => void) | null)?.();
												(tx.oncomplete as (() => void) | null)?.();
											}
										});
										return req;
									},
									get(id: string) {
										const req: Record<string, unknown> = {
											result: records.get(id),
											error: null,
											onsuccess: null,
											onerror: null
										};
										queueMicrotask(() => {
											(req.onsuccess as (() => void) | null)?.();
										});
										return req;
									}
								};
							}
						};
						return tx;
					}
				};
				queueMicrotask(() => {
					openReq.result = fakeDb;
					(openReq.onsuccess as (() => void) | null)?.();
				});
				return openReq as unknown as IDBOpenDBRequest;
			}
		} as unknown as IDBFactory;
	}

	const okFactory = createMockFactory(false);
	const sampleBlob = new Blob([new Uint8Array([0xff, 0xd8, 0xff, 0xe0])], { type: 'image/jpeg' });

	await saveMediaRecord(
		{
			id: 'med_persist_1',
			tenantId: 'tenant_noir_atelier',
			kind: 'image',
			fileName: 'look.jpg',
			mimeType: 'image/jpeg',
			sizeBytes: 4,
			blob: sampleBlob,
			createdAt: '2026-12-10T00:00:00Z'
		},
		okFactory
	);

	const sameTenant = await getMediaRecord('med_persist_1', 'tenant_noir_atelier', okFactory);
	assert.ok(sameTenant);
	assert.equal(sameTenant.fileName, 'look.jpg');

	// Cross-tenant read must return null
	const otherTenant = await getMediaRecord('med_persist_1', 'tenant_riyadh_studio', okFactory);
	assert.equal(otherTenant, null);

	// Quota exceeded must surface StorageQuotaError
	const fullFactory = createMockFactory(true);
	await assert.rejects(
		() =>
			saveMediaRecord(
				{
					id: 'med_fail',
					tenantId: 'tenant_noir_atelier',
					kind: 'image',
					fileName: 'big.jpg',
					mimeType: 'image/jpeg',
					sizeBytes: 4,
					blob: sampleBlob,
					createdAt: '2026-12-10T00:00:00Z'
				},
				fullFactory
			),
		(err) => err instanceof StorageQuotaError
	);
});
