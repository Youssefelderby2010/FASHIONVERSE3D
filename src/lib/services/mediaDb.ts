export const MEDIA_DB_NAME = 'fashionverse_media_v1';
export const MEDIA_DB_VERSION = 1;
export const MEDIA_STORE_NAME = 'assets';

export interface StoredMediaRecord {
	id: string;
	tenantId: string;
	kind: 'image' | 'model3d';
	fileName: string;
	mimeType: string;
	sizeBytes: number;
	blob: Blob;
	createdAt: string;
}

export class StorageQuotaError extends Error {
	readonly code = 'STORAGE_QUOTA_EXCEEDED';
	readonly messageEn: string;
	readonly messageAr: string;

	constructor(messageEn?: string, messageAr?: string) {
		const en =
			messageEn ??
			'Browser storage quota exceeded. Remove unused images/3D models or configure Cloudflare R2 storage.';
		const ar =
			messageAr ??
			'تم تجاوز سعة التخزين المحلي في المتصفح. يرجى حذف بعض الصور أو المجسمات أو ربط تخزين Cloudflare R2.';
		super(en);
		this.name = 'StorageQuotaError';
		this.messageEn = en;
		this.messageAr = ar;
	}
}

export function isQuotaExceededError(err: unknown): boolean {
	if (!err || typeof err !== 'object') return false;
	const candidate = err as { name?: string; code?: number; message?: string };
	if (
		candidate.name === 'QuotaExceededError' ||
		candidate.name === 'NS_ERROR_DOM_QUOTA_REACHED' ||
		candidate.code === 22 ||
		candidate.code === 1014
	) {
		return true;
	}
	return typeof candidate.message === 'string' && /quota/i.test(candidate.message);
}

const activeObjectUrls = new Map<string, string>();

export function registerMediaObjectUrl(mediaId: string, blob: Blob): string {
	const existing = activeObjectUrls.get(mediaId);
	if (existing) {
		return existing;
	}
	const objectUrl = URL.createObjectURL(blob);
	activeObjectUrls.set(mediaId, objectUrl);
	return objectUrl;
}

export function getCachedMediaObjectUrl(mediaId: string): string | null {
	return activeObjectUrls.get(mediaId) ?? null;
}

export function revokeMediaObjectUrl(mediaId: string): void {
	const existing = activeObjectUrls.get(mediaId);
	if (existing) {
		try {
			URL.revokeObjectURL(existing);
		} catch {
			// Ignore environments without URL.revokeObjectURL
		}
		activeObjectUrls.delete(mediaId);
	}
}

export function revokeAllMediaObjectUrls(): void {
	for (const [id, url] of activeObjectUrls.entries()) {
		try {
			URL.revokeObjectURL(url);
		} catch {
			// Ignore
		}
		activeObjectUrls.delete(id);
	}
}

function getIndexedDbFactory(customFactory?: IDBFactory): IDBFactory {
	if (customFactory) return customFactory;
	if (typeof window !== 'undefined' && window.indexedDB) {
		return window.indexedDB;
	}
	throw new Error('IndexedDB is unavailable in this runtime.');
}

function openMediaDatabase(customFactory?: IDBFactory): Promise<IDBDatabase> {
	const idb = getIndexedDbFactory(customFactory);
	return new Promise((resolve, reject) => {
		const request = idb.open(MEDIA_DB_NAME, MEDIA_DB_VERSION);
		request.onupgradeneeded = () => {
			const db = request.result;
			if (!db.objectStoreNames.contains(MEDIA_STORE_NAME)) {
				const store = db.createObjectStore(MEDIA_STORE_NAME, { keyPath: 'id' });
				store.createIndex('tenantId', 'tenantId', { unique: false });
			}
		};
		request.onsuccess = () => resolve(request.result);
		request.onerror = () => reject(request.error ?? new Error('Failed to open IndexedDB.'));
	});
}

export async function saveMediaRecord(
	record: StoredMediaRecord,
	customFactory?: IDBFactory
): Promise<void> {
	const db = await openMediaDatabase(customFactory);
	try {
		await new Promise<void>((resolve, reject) => {
			const tx = db.transaction(MEDIA_STORE_NAME, 'readwrite');
			const store = tx.objectStore(MEDIA_STORE_NAME);
			const req = store.put(record);

			req.onerror = () => {
				const err = req.error ?? tx.error;
				if (isQuotaExceededError(err)) {
					reject(new StorageQuotaError());
				} else {
					reject(err ?? new Error('Failed to store media asset in IndexedDB.'));
				}
			};
			tx.onabort = () => {
				if (isQuotaExceededError(tx.error)) {
					reject(new StorageQuotaError());
				} else {
					reject(tx.error ?? new Error('IndexedDB transaction aborted.'));
				}
			};
			tx.onerror = () => {
				if (isQuotaExceededError(tx.error)) {
					reject(new StorageQuotaError());
				} else {
					reject(tx.error ?? new Error('IndexedDB transaction failed.'));
				}
			};
			tx.oncomplete = () => resolve();
		});
	} finally {
		db.close();
	}
}

export async function getMediaRecord(
	id: string,
	tenantId: string,
	customFactory?: IDBFactory
): Promise<StoredMediaRecord | null> {
	const db = await openMediaDatabase(customFactory);
	try {
		return await new Promise<StoredMediaRecord | null>((resolve, reject) => {
			const tx = db.transaction(MEDIA_STORE_NAME, 'readonly');
			const store = tx.objectStore(MEDIA_STORE_NAME);
			const req = store.get(id);
			req.onsuccess = () => {
				const rec = req.result as StoredMediaRecord | undefined;
				if (!rec || rec.tenantId !== tenantId) {
					resolve(null);
					return;
				}
				resolve(rec);
			};
			req.onerror = () => reject(req.error ?? new Error('Failed to read media asset from IndexedDB.'));
		});
	} finally {
		db.close();
	}
}

export async function deleteMediaRecord(
	id: string,
	tenantId: string,
	customFactory?: IDBFactory
): Promise<void> {
	revokeMediaObjectUrl(id);
	const db = await openMediaDatabase(customFactory);
	try {
		await new Promise<void>((resolve, reject) => {
			const tx = db.transaction(MEDIA_STORE_NAME, 'readwrite');
			const store = tx.objectStore(MEDIA_STORE_NAME);
			const getReq = store.get(id);
			getReq.onsuccess = () => {
				const rec = getReq.result as StoredMediaRecord | undefined;
				if (rec && rec.tenantId === tenantId) {
					store.delete(id);
				}
			};
			tx.oncomplete = () => resolve();
			tx.onerror = () => reject(tx.error ?? new Error('Failed to delete media asset from IndexedDB.'));
		});
	} finally {
		db.close();
	}
}

export async function resolveMediaObjectUrl(
	mediaId: string,
	tenantId: string,
	customFactory?: IDBFactory
): Promise<string | null> {
	const cached = getCachedMediaObjectUrl(mediaId);
	if (cached) return cached;

	const record = await getMediaRecord(mediaId, tenantId, customFactory);
	if (!record) return null;

	return registerMediaObjectUrl(mediaId, record.blob);
}
