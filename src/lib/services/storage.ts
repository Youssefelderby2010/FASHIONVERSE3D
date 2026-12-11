import type {
	ImageViewAngle,
	Model3DAsset,
	Product,
	ProductFormDraft,
	ProductImage,
	TenantStore
} from '$lib/types/fashion';
import {
	StorageQuotaError,
	deleteMediaRecord,
	getMediaRecord,
	isQuotaExceededError,
	registerMediaObjectUrl,
	resolveMediaObjectUrl,
	saveMediaRecord
} from '$lib/services/mediaDb';
import { validateGlbBuffer, validateGltfJsonText } from '$lib/services/glbUtils';

export const MAX_IMAGE_BYTES = 8 * 1024 * 1024; // 8 MB
export const MAX_MODEL_BYTES = 35 * 1024 * 1024; // 35 MB
export const ALLOWED_IMAGE_MIME = ['image/jpeg', 'image/png', 'image/webp'] as const;

export function getTenantStorageKey(
	tenantId: string,
	resource: 'products' | 'draft' | 'orders'
): string {
	return `fv3d:tenant:${tenantId}:${resource}`;
}

function serializeImageForLocalStorage(img: ProductImage): ProductImage {
	if (img.url.startsWith('data:')) {
		throw new StorageQuotaError(
			'Base64 data URLs are blocked from localStorage. Store images in IndexedDB or Cloudflare R2.',
			'يُمنع حفظ الصور بصيغة Base64 داخل localStorage. استخدم IndexedDB أو Cloudflare R2.'
		);
	}
	if (img.mediaId && (img.url.startsWith('blob:') || img.storageKind === 'indexeddb')) {
		return {
			...img,
			url: `idb://${img.mediaId}`,
			storageKind: 'indexeddb'
		};
	}
	return img;
}

function serializeModelForLocalStorage(model: Model3DAsset | null): Model3DAsset | null {
	if (!model) return null;
	if (model.url.startsWith('data:')) {
		throw new StorageQuotaError(
			'Base64 3D models are blocked from localStorage. Store GLB blobs in IndexedDB or Cloudflare R2.',
			'يُمنع حفظ ملفات 3D بصيغة Base64 داخل localStorage.'
		);
	}
	if (model.mediaId && (model.url.startsWith('blob:') || model.storageKind === 'indexeddb')) {
		return {
			...model,
			url: `idb://${model.mediaId}`,
			storageKind: 'indexeddb'
		};
	}
	return model;
}

export function serializeProductsForLocalStorage(products: Product[]): Product[] {
	return products.map((product) => ({
		...product,
		images: product.images.map(serializeImageForLocalStorage),
		model3D: serializeModelForLocalStorage(product.model3D)
	}));
}

export function serializeDraftForLocalStorage(draft: ProductFormDraft): ProductFormDraft {
	return {
		...draft,
		images: draft.images.map(serializeImageForLocalStorage),
		model3D: serializeModelForLocalStorage(draft.model3D)
	};
}

export function extractMediaId(url: string, explicitMediaId?: string): string | null {
	if (explicitMediaId) return explicitMediaId;
	if (url.startsWith('idb://')) return url.slice('idb://'.length);
	return null;
}

export function loadTenantProducts(tenantId: string): Product[] | null {
	if (typeof window === 'undefined') return null;
	try {
		const raw = window.localStorage.getItem(getTenantStorageKey(tenantId, 'products'));
		if (!raw) return null;
		const parsed = JSON.parse(raw);
		return Array.isArray(parsed) ? (parsed as Product[]) : null;
	} catch {
		return null;
	}
}

export function saveTenantProducts(
	tenantId: string,
	products: Product[],
	storage: Storage | undefined = typeof window !== 'undefined' ? window.localStorage : undefined
): void {
	if (!storage) return;
	const serialized = serializeProductsForLocalStorage(products);
	try {
		storage.setItem(getTenantStorageKey(tenantId, 'products'), JSON.stringify(serialized));
	} catch (err) {
		if (isQuotaExceededError(err)) {
			throw new StorageQuotaError(
				'Product catalog metadata exceeded browser storage quota.',
				'تم تجاوز سعة التخزين المحلي عند حفظ بيانات المنتجات.'
			);
		}
		throw err instanceof Error ? err : new Error('Failed to save products to local storage.');
	}
}

export function loadTenantDraft(tenantId: string): ProductFormDraft | null {
	if (typeof window === 'undefined') return null;
	try {
		const raw = window.localStorage.getItem(getTenantStorageKey(tenantId, 'draft'));
		if (!raw) return null;
		return JSON.parse(raw) as ProductFormDraft;
	} catch {
		return null;
	}
}

export function saveTenantDraft(
	tenantId: string,
	draft: ProductFormDraft,
	storage: Storage | undefined = typeof window !== 'undefined' ? window.localStorage : undefined
): void {
	if (!storage) return;
	const serialized = serializeDraftForLocalStorage(draft);
	try {
		storage.setItem(getTenantStorageKey(tenantId, 'draft'), JSON.stringify(serialized));
	} catch (err) {
		if (isQuotaExceededError(err)) {
			throw new StorageQuotaError(
				'Product draft exceeded browser storage quota.',
				'تم تجاوز سعة التخزين المحلي لمسودة المنتج.'
			);
		}
		throw err instanceof Error ? err : new Error('Failed to save product draft.');
	}
}

export function clearTenantDraft(tenantId: string): void {
	if (typeof window === 'undefined') return;
	window.localStorage.removeItem(getTenantStorageKey(tenantId, 'draft'));
}

export function loadTenantsRegistry(): TenantStore[] | null {
	if (typeof window === 'undefined') return null;
	try {
		const raw = window.localStorage.getItem('fv3d:tenants');
		if (!raw) return null;
		const parsed = JSON.parse(raw);
		return Array.isArray(parsed) ? (parsed as TenantStore[]) : null;
	} catch {
		return null;
	}
}

export function saveTenantsRegistry(tenants: TenantStore[]): void {
	if (typeof window === 'undefined') return;
	try {
		window.localStorage.setItem('fv3d:tenants', JSON.stringify(tenants));
	} catch (err) {
		if (isQuotaExceededError(err)) {
			throw new StorageQuotaError();
		}
		throw err instanceof Error ? err : new Error('Failed to save stores registry.');
	}
}

export async function hydrateProductsMediaUrls(
	tenantId: string,
	products: Product[]
): Promise<Product[]> {
	return Promise.all(
		products.map(async (product) => {
			if (product.tenantId !== tenantId) return product;
			const hydratedImages = await Promise.all(
				product.images.map(async (img) => {
					const mediaId = extractMediaId(img.url, img.mediaId);
					if (!mediaId) return img;
					const resolved = await resolveMediaObjectUrl(mediaId, tenantId);
					return resolved ? { ...img, mediaId, url: resolved, storageKind: 'indexeddb' as const } : img;
				})
			);

			let hydratedModel = product.model3D;
			if (hydratedModel) {
				const modelMediaId = extractMediaId(hydratedModel.url, hydratedModel.mediaId);
				if (modelMediaId) {
					const resolvedModelUrl = await resolveMediaObjectUrl(modelMediaId, tenantId);
					if (resolvedModelUrl) {
						hydratedModel = {
							...hydratedModel,
							mediaId: modelMediaId,
							url: resolvedModelUrl,
							storageKind: 'indexeddb'
						};
					}
				}
			}

			return {
				...product,
				images: hydratedImages,
				model3D: hydratedModel
			};
		})
	);
}

export async function hydrateDraftMediaUrls(
	tenantId: string,
	draft: ProductFormDraft
): Promise<ProductFormDraft> {
	const hydratedImages = await Promise.all(
		draft.images.map(async (img) => {
			const mediaId = extractMediaId(img.url, img.mediaId);
			if (!mediaId) return img;
			const resolved = await resolveMediaObjectUrl(mediaId, tenantId);
			return resolved ? { ...img, mediaId, url: resolved, storageKind: 'indexeddb' as const } : img;
		})
	);

	let hydratedModel = draft.model3D;
	if (hydratedModel) {
		const modelMediaId = extractMediaId(hydratedModel.url, hydratedModel.mediaId);
		if (modelMediaId) {
			const resolved = await resolveMediaObjectUrl(modelMediaId, tenantId);
			if (resolved) {
				hydratedModel = {
					...hydratedModel,
					mediaId: modelMediaId,
					url: resolved,
					storageKind: 'indexeddb'
				};
			}
		}
	}

	return {
		...draft,
		images: hydratedImages,
		model3D: hydratedModel
	};
}

async function tryUploadToServerR2(
	file: File,
	kind: 'image' | 'model3d',
	productIdHint = 'draft'
): Promise<{ uploaded: true; r2Key?: string; imageKitFileId?: string; url: string } | { uploaded: false; error?: string }> {
	if (typeof fetch === 'undefined') return { uploaded: false };
	try {
		const fd = new FormData();
		fd.append('file', file);
		fd.append('kind', kind);
		fd.append('productId', productIdHint);

		const res = await fetch('/api/media', {
			method: 'POST',
			credentials: 'same-origin',
			body: fd
		});

		if (res.status === 201) {
			const data = (await res.json()) as { r2Key?: string; imageKitFileId?: string; url?: string; storage?: string };
			if (data.url && kind === 'image' && data.storage === 'imagekit' && data.imageKitFileId) {
				return { uploaded: true, imageKitFileId: data.imageKitFileId, url: data.url };
			}
			if (data.r2Key && data.url && data.storage === 'r2') {
				return { uploaded: true, r2Key: data.r2Key, url: data.url };
			}
		}
		return { uploaded: false };
	} catch {
		return { uploaded: false };
	}
}

async function measureImageDimensions(file: File): Promise<{ width: number; height: number }> {
	if (typeof Image === 'undefined' || typeof URL.createObjectURL !== 'function') {
		return { width: 0, height: 0 };
	}
	const tempUrl = URL.createObjectURL(file);
	try {
		return await new Promise<{ width: number; height: number }>((resolve) => {
			const img = new Image();
			img.onload = () => resolve({ width: img.naturalWidth, height: img.naturalHeight });
			img.onerror = () => resolve({ width: 0, height: 0 });
			img.src = tempUrl;
		});
	} finally {
		URL.revokeObjectURL(tempUrl);
	}
}

export async function validateAndPersistImageFile(
	file: File,
	tenantId: string,
	viewAngle: ImageViewAngle,
	isPrimary: boolean,
	options?: { persistInStore?: boolean; productIdHint?: string }
): Promise<
	| { ok: true; image: ProductImage; file: File }
	| { ok: false; errorEn: string; errorAr: string }
> {
	if (!ALLOWED_IMAGE_MIME.includes(file.type as (typeof ALLOWED_IMAGE_MIME)[number])) {
		return {
			ok: false,
			errorEn: `Unsupported image format "${file.name}". Use JPG, PNG, or WEBP.`,
			errorAr: `صيغة الملف "${file.name}" غير مدعومة. استخدم JPG أو PNG أو WEBP.`
		};
	}

	if (file.size === 0) {
		return {
			ok: false,
			errorEn: `"${file.name}" is empty (0 bytes).`,
			errorAr: `الملف "${file.name}" فارغ.`
		};
	}

	if (file.size > MAX_IMAGE_BYTES) {
		return {
			ok: false,
			errorEn: `"${file.name}" exceeds the 8 MB limit.`,
			errorAr: `حجم الملف "${file.name}" يتجاوز الحد الأقصى 8 ميجابايت.`
		};
	}

	const dimensions = await measureImageDimensions(file);
	const imageId = `img_${crypto.randomUUID().slice(0, 8)}`;

	if (options?.persistInStore === false) {
		const objectUrl = registerMediaObjectUrl(imageId, file);
		return {
			ok: true,
			file,
			image: {
				id: imageId,
				mediaId: imageId,
				viewAngle,
				url: objectUrl,
				fileName: file.name,
				mimeType: file.type as ProductImage['mimeType'],
				sizeBytes: file.size,
				width: dimensions.width || undefined,
				height: dimensions.height || undefined,
				isPrimary,
				storageKind: 'indexeddb'
			}
		};
	}

	// Prefer Cloudflare R2 upload when authenticated & bucket bound; fallback to IndexedDB locally
	const r2Upload = await tryUploadToServerR2(file, 'image', options?.productIdHint);
	if (r2Upload.uploaded) {
		return {
			ok: true,
			file,
			image: {
				id: imageId,
				viewAngle,
				url: r2Upload.url,
				...(r2Upload.r2Key ? { r2Key: r2Upload.r2Key } : {}),
				...(r2Upload.imageKitFileId ? { imageKitFileId: r2Upload.imageKitFileId } : {}),
				fileName: file.name,
				mimeType: file.type as ProductImage['mimeType'],
				sizeBytes: file.size,
				width: dimensions.width || undefined,
				height: dimensions.height || undefined,
				isPrimary,
				storageKind: r2Upload.imageKitFileId ? 'imagekit' : 'r2'
			}
		};
	}

	const mediaId = `med_${crypto.randomUUID().slice(0, 12)}`;
	try {
		await saveMediaRecord({
			id: mediaId,
			tenantId,
			kind: 'image',
			fileName: file.name,
			mimeType: file.type,
			sizeBytes: file.size,
			blob: file,
			createdAt: new Date().toISOString()
		});
		const objectUrl = registerMediaObjectUrl(mediaId, file);
		return {
			ok: true,
			file,
			image: {
				id: imageId,
				mediaId,
				viewAngle,
				url: objectUrl,
				fileName: file.name,
				mimeType: file.type as ProductImage['mimeType'],
				sizeBytes: file.size,
				width: dimensions.width || undefined,
				height: dimensions.height || undefined,
				isPrimary,
				storageKind: 'indexeddb'
			}
		};
	} catch (err) {
		if (err instanceof StorageQuotaError || isQuotaExceededError(err)) {
			const quotaErr = err instanceof StorageQuotaError ? err : new StorageQuotaError();
			return {
				ok: false,
				errorEn: quotaErr.messageEn,
				errorAr: quotaErr.messageAr
			};
		}
		return {
			ok: false,
			errorEn: err instanceof Error ? err.message : 'Failed to store uploaded image locally.',
			errorAr: 'تعذر حفظ الصورة المرفوعة في التخزين المحلي.'
		};
	}
}

export async function validateAndPersistModelAsset(
	file: File,
	tenantId: string,
	options?: { productIdHint?: string }
): Promise<{ ok: true; asset: Model3DAsset } | { ok: false; errorEn: string; errorAr: string }> {
	const lower = file.name.toLowerCase();
	const format = lower.endsWith('.glb') ? 'glb' : lower.endsWith('.gltf') ? 'gltf' : null;
	if (!format) {
		return {
			ok: false,
			errorEn: 'Only binary .glb or .gltf 3D garment files are supported.',
			errorAr: 'يتم دعم ملفات .glb أو .gltf ثلاثية الأبعاد فقط.'
		};
	}

	if (file.size === 0 || file.size > MAX_MODEL_BYTES) {
		return {
			ok: false,
			errorEn: '3D model must be between 1 byte and 35 MB.',
			errorAr: 'يجب أن يكون حجم المجسم أقل من 35 ميجابايت.'
		};
	}

	// Validate real binary GLB header or glTF JSON structure before storing
	const buf = await file.arrayBuffer();
	const check =
		format === 'glb'
			? validateGlbBuffer(buf)
			: validateGltfJsonText(new TextDecoder().decode(buf), file.size);
	if (!check.valid) {
		return {
			ok: false,
			errorEn: check.errorEn ?? 'Invalid 3D model file.',
			errorAr: check.errorAr ?? 'ملف المجسم ثلاثي الأبعاد غير صالح.'
		};
	}

	const modelId = `m3d_${crypto.randomUUID().slice(0, 8)}`;
	const r2Upload = await tryUploadToServerR2(file, 'model3d', options?.productIdHint);
	if (r2Upload.uploaded) {
		return {
			ok: true,
			asset: {
				id: modelId,
				fileName: file.name,
				url: r2Upload.url,
				r2Key: r2Upload.r2Key,
				format,
				sizeBytes: file.size,
				storageKind: 'r2',
				ready: true
			}
		};
	}

	const mediaId = `med3d_${crypto.randomUUID().slice(0, 12)}`;
	try {
		await saveMediaRecord({
			id: mediaId,
			tenantId,
			kind: 'model3d',
			fileName: file.name,
			mimeType: file.type || (format === 'glb' ? 'model/gltf-binary' : 'model/gltf+json'),
			sizeBytes: file.size,
			blob: file,
			createdAt: new Date().toISOString()
		});
		const objectUrl = registerMediaObjectUrl(mediaId, file);
		return {
			ok: true,
			asset: {
				id: modelId,
				mediaId,
				fileName: file.name,
				url: objectUrl,
				format,
				sizeBytes: file.size,
				storageKind: 'indexeddb',
				ready: true
			}
		};
	} catch (err) {
		if (err instanceof StorageQuotaError || isQuotaExceededError(err)) {
			const quotaErr = err instanceof StorageQuotaError ? err : new StorageQuotaError();
			return {
				ok: false,
				errorEn: quotaErr.messageEn,
				errorAr: quotaErr.messageAr
			};
		}
		return {
			ok: false,
			errorEn: err instanceof Error ? err.message : 'Failed to store 3D GLB file locally.',
			errorAr: 'تعذر حفظ ملف المجسم ثلاثي الأبعاد محليًا.'
		};
	}
}

export async function loadImageBlobForUpload(
	image: ProductImage,
	tenantId: string
): Promise<Blob | null> {
	const mediaId = extractMediaId(image.url, image.mediaId);
	if (mediaId) {
		const rec = await getMediaRecord(mediaId, tenantId);
		if (rec) return rec.blob;
	}
	if (image.url && !image.url.startsWith('idb://') && typeof fetch !== 'undefined') {
		try {
			const res = await fetch(image.url, { credentials: 'same-origin' });
			if (res.ok) return await res.blob();
		} catch {
			return null;
		}
	}
	return null;
}

export async function cleanupOrphanedMediaAsset(
	asset: { mediaId?: string; r2Key?: string; url: string },
	tenantId: string
): Promise<void> {
	const mediaId = extractMediaId(asset.url, asset.mediaId);
	if (mediaId) {
		try {
			await deleteMediaRecord(mediaId, tenantId);
		} catch {
			// Best-effort cleanup
		}
	}
	if ('imageKitFileId' in asset && asset.imageKitFileId && typeof fetch !== 'undefined') {
		try {
			await fetch(`/api/media/${encodeURI(`imagekit/${tenantId}/${asset.imageKitFileId}`)}`, { method: 'DELETE', credentials: 'same-origin' });
		} catch { /* Best-effort ImageKit cleanup */ }
	}
	if (asset.r2Key && typeof fetch !== 'undefined') {
		try {
			await fetch(`/api/media/${encodeURI(asset.r2Key)}`, {
				method: 'DELETE',
				credentials: 'same-origin'
			});
		} catch {
			// Best-effort R2 cleanup
		}
	}
}
