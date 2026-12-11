export type Locale = 'en' | 'ar';

export type ProductCategory = 'men' | 'women' | 'kids' | 'accessories';

export type ImageViewAngle = 'front' | 'back' | 'side' | 'detail';

export type ExperienceType = 'virtual_try_on' | '3d_viewer' | 'both';

export type StudioStatus = 'draft' | 'ready_for_api' | 'published';

export type MediaStorageKind = 'static' | 'indexeddb' | 'r2' | 'imagekit';

export interface ProductColor {
	id: string;
	name: string;
	nameAr: string;
	hex: string;
}

export type ProductSize = 'XS' | 'S' | 'M' | 'L' | 'XL' | 'XXL' | 'One Size';

export interface ProductImage {
	id: string;
	viewAngle: ImageViewAngle;
	url: string;
	fileName: string;
	mimeType: 'image/jpeg' | 'image/png' | 'image/webp';
	sizeBytes: number;
	width?: number;
	height?: number;
	isPrimary: boolean;
	mediaId?: string;
	r2Key?: string;
	imageKitFileId?: string;
	storageKind?: MediaStorageKind;
}

export interface Model3DAsset {
	id: string;
	fileName: string;
	url: string;
	format: 'glb' | 'gltf';
	sizeBytes: number;
	polyCount?: number;
	mediaId?: string;
	r2Key?: string;
	storageKind?: MediaStorageKind;
	ready: boolean;
}

export interface Product {
	id: string;
	tenantId: string;
	sku: string;
	name: string;
	nameAr: string;
	description: string;
	descriptionAr: string;
	price: number;
	discountPrice: number | null;
	category: ProductCategory;
	sizes: ProductSize[];
	colors: ProductColor[];
	stock: number;
	images: ProductImage[];
	model3D: Model3DAsset | null;
	experienceType: ExperienceType;
	studioStatus: StudioStatus;
	viewsCount: number;
	tryOnCount: number;
	isDemoData: boolean;
	createdAt: string;
	updatedAt: string;
}

export interface ProductFormDraft {
	name: string;
	nameAr: string;
	description: string;
	descriptionAr: string;
	price: string;
	discountPrice: string;
	category: ProductCategory;
	sizes: ProductSize[];
	colors: ProductColor[];
	stock: string;
	experienceType: ExperienceType;
	images: ProductImage[];
	model3D: Model3DAsset | null;
}

export interface TenantStore {
	id: string;
	slug: string;
	name: string;
	nameAr: string;
	city: string;
	cityAr: string;
	plan: 'Atelier' | 'Enterprise';
	currency: string;
	isDemo: boolean;
	ownerUserId?: string;
}

export interface MerchantSessionInfo {
	authenticated: boolean;
	userId: string;
	email: string;
	displayName: string;
	ownedTenantIds: string[];
	activeTenantId: string;
}

export interface MerchantOrder {
	id: string;
	tenantId: string;
	customerName: string;
	productName: string;
	productNameAr: string;
	amount: number;
	status: 'confirmed' | 'processing' | 'shipped';
	createdAt: string;
}

export interface ImageReadinessCheck {
	id: string;
	labelEn: string;
	labelAr: string;
	passed: boolean;
	detailEn: string;
	detailAr: string;
}

export interface StudioReadinessReport {
	scorePercent: number;
	readyFor3D: boolean;
	readyForTryOn: boolean;
	checks: ImageReadinessCheck[];
}

export type TryOnJobStatus =
	| 'idle'
	| 'uploading'
	| 'processing'
	| 'succeeded'
	| 'failed'
	| 'provider_offline';

export interface TryOnJob {
	id: string;
	tenantId: string;
	productId: string;
	customerPhotoUrl: string;
	consentGranted: boolean;
	status: TryOnJobStatus;
	providerName: string;
	resultImageUrl?: string;
	messageEn: string;
	messageAr: string;
	createdAt: string;
}

export interface ToastMessage {
	id: string;
	type: 'success' | 'error' | 'info' | 'warning';
	title: string;
	description?: string;
}

export interface ConfirmDialogState {
	open: boolean;
	title: string;
	message: string;
	confirmLabel: string;
	cancelLabel: string;
	destructive?: boolean;
	onConfirm?: () => void;
}
