import type {
	ConfirmDialogState,
	Locale,
	MerchantOrder,
	MerchantSessionInfo,
	Product,
	ProductFormDraft,
	TenantStore,
	ToastMessage,
	TryOnJob
} from '$lib/types/fashion';
import {
	StorageQuotaError
} from '$lib/services/mediaDb';
import {
	cleanupOrphanedMediaAsset,
	clearTenantDraft,
	hydrateDraftMediaUrls,
	hydrateProductsMediaUrls,
	loadTenantDraft,
	loadTenantProducts,
	saveTenantDraft,
	saveTenantProducts
} from '$lib/services/storage';

export const PUBLIC_DEMO_TENANTS: TenantStore[] = [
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

function createDemoProductsForTenant(tenantId: string): Product[] {
	if (tenantId === 'tenant_riyadh_studio') {
		return [
			{
				id: 'prod_qaf_hoodie_01',
				tenantId,
				sku: 'QAF-HD-402',
				name: 'Sculpted Heavyweight Knit Hoodie',
				nameAr: 'هودي تريكو ثقيل بتصميم معماري',
				description:
					'Architectural 520gsm organic fleece hoodie with tonal panel seams, structured drape hood, and anodized violet cord tips.',
				descriptionAr:
					'هودي قطني ثقيل بوزن 520 جم بتفاصيل خياطة معمارية وقبعة منسدلة مع أطراف معدنية بنفسجية داكنة.',
				price: 290,
				discountPrice: 245,
				category: 'men',
				sizes: ['S', 'M', 'L', 'XL'],
				colors: [
					{ id: 'c1', name: 'Slate Charcoal', nameAr: 'فحمي داكن', hex: '#20222d' },
					{ id: 'c2', name: 'Deep Violet', nameAr: 'بنفسجي ليلي', hex: '#5b21b6' }
				],
				stock: 34,
				images: [
					{
						id: 'img_qaf_1',
						viewAngle: 'front',
						url: '/images/product_knit_hoodie_1796976518676.jpg',
						fileName: 'knit-hoodie-front.jpg',
						mimeType: 'image/jpeg',
						sizeBytes: 382400,
						width: 1200,
						height: 900,
						isPrimary: true,
						storageKind: 'static'
					}
				],
				model3D: {
					id: 'm3d_qaf_1',
					fileName: 'atelier_knit_hoodie.glb',
					url: '/models/atelier_knit_hoodie.glb',
					format: 'glb',
					sizeBytes: 85544,
					polyCount: 4120,
					storageKind: 'static',
					ready: true
				},
				experienceType: 'both',
				studioStatus: 'published',
				viewsCount: 940,
				tryOnCount: 218,
				isDemoData: true,
				createdAt: '2026-11-22T10:00:00Z',
				updatedAt: '2026-12-01T14:20:00Z'
			},
			{
				id: 'prod_qaf_blazer_02',
				tenantId,
				sku: 'QAF-BZ-118',
				name: 'Matte Silk Double-Breasted Blazer',
				nameAr: 'بليزر حريري مزدوج الصدر',
				description:
					'Sharp shoulder line crafted in matte wool-silk blend for contemporary evening tailoring.',
				descriptionAr:
					'بليزر رسمي بقصة كتف دقيقة من مزيج الصوف والحرير غير اللامع لإطلالة مسائية معاصرة.',
				price: 680,
				discountPrice: null,
				category: 'women',
				sizes: ['XS', 'S', 'M', 'L'],
				colors: [{ id: 'c3', name: 'Matte Obsidian', nameAr: 'أسود مطفي', hex: '#14161f' }],
				stock: 12,
				images: [
					{
						id: 'img_qaf_2',
						viewAngle: 'front',
						url: '/images/product_silk_blazer_1796976518264.jpg',
						fileName: 'silk-blazer-front.jpg',
						mimeType: 'image/jpeg',
						sizeBytes: 341000,
						width: 1200,
						height: 900,
						isPrimary: true,
						storageKind: 'static'
					}
				],
				model3D: null,
				experienceType: 'virtual_try_on',
				studioStatus: 'ready_for_api',
				viewsCount: 615,
				tryOnCount: 164,
				isDemoData: true,
				createdAt: '2026-11-28T08:30:00Z',
				updatedAt: '2026-12-03T11:15:00Z'
			}
		];
	}

	if (tenantId !== 'tenant_noir_atelier') {
		return [];
	}

	return [
		{
			id: 'prod_noir_trench_01',
			tenantId,
			sku: 'NAM-TR-001',
			name: 'Obsidian Tailored Wool Trench',
			nameAr: 'معطف ترنش صوف أوابسيديان',
			description:
				'Structured Italian virgin-wool overcoat featuring peaked lapels, gunmetal waist hardware, and satin interior piping.',
			descriptionAr:
				'معطف ترنش فاخر من الصوف الإيطالي مع ياقة حادة وحزام بإبزيم معدني داكن وبطانة ساتان.',
			price: 890,
			discountPrice: 740,
			category: 'women',
			sizes: ['XS', 'S', 'M', 'L', 'XL'],
			colors: [
				{ id: 'c_obs', name: 'Obsidian Charcoal', nameAr: 'فحمي عميق', hex: '#1b1e28' },
				{ id: 'c_vio', name: 'Imperial Plum', nameAr: 'بنفسجي داكن', hex: '#3b1d6a' }
			],
			stock: 18,
			images: [
				{
					id: 'img_trench_front',
					viewAngle: 'front',
					url: '/images/product_obsidian_coat_1796976517851.jpg',
					fileName: 'obsidian-trench-front.jpg',
					mimeType: 'image/jpeg',
					sizeBytes: 412000,
					width: 1200,
					height: 900,
					isPrimary: true,
					storageKind: 'static'
				},
				{
					id: 'img_trench_detail',
					viewAngle: 'detail',
					url: '/images/hero_fashion_atelier_1796976518160.jpg',
					fileName: 'obsidian-trench-editorial.jpg',
					mimeType: 'image/jpeg',
					sizeBytes: 510000,
					width: 1600,
					height: 900,
					isPrimary: false,
					storageKind: 'static'
				}
			],
			model3D: {
				id: 'm3d_trench_1',
				fileName: 'obsidian_trench_coat.glb',
				url: '/models/obsidian_trench_coat.glb',
				format: 'glb',
				sizeBytes: 86284,
				polyCount: 4480,
				storageKind: 'static',
				ready: true
			},
			experienceType: 'both',
			studioStatus: 'published',
			viewsCount: 2840,
			tryOnCount: 612,
			isDemoData: true,
			createdAt: '2026-11-12T09:00:00Z',
			updatedAt: '2026-12-04T16:40:00Z'
		},
		{
			id: 'prod_noir_bomber_02',
			tenantId,
			sku: 'NAM-BM-204',
			name: 'Midnight Technical Flight Bomber',
			nameAr: 'جاكيت بومبر تقني كحلي داكن',
			description:
				'Water-repellent Japanese nylon twill flight jacket with brushed steel two-way zipper and electric violet silk lining.',
			descriptionAr:
				'جاكيت طيارين من النايلون الياباني المقاوم للماء بسحّاب معدني مزدوج وبطانة حريرية باللون البنفسجي.',
			price: 540,
			discountPrice: 465,
			category: 'men',
			sizes: ['S', 'M', 'L', 'XL'],
			colors: [
				{ id: 'c_nav', name: 'Midnight Navy', nameAr: 'كحلي ليلي', hex: '#151d36' },
				{ id: 'c_elec', name: 'Electric Violet', nameAr: 'بنفسجي كهربائي', hex: '#6d28d9' }
			],
			stock: 27,
			images: [
				{
					id: 'img_bomber_front',
					viewAngle: 'front',
					url: '/images/product_violet_jacket_1796976518241.jpg',
					fileName: 'midnight-bomber-front.jpg',
					mimeType: 'image/jpeg',
					sizeBytes: 394000,
					width: 1200,
					height: 900,
					isPrimary: true,
					storageKind: 'static'
				}
			],
			model3D: {
				id: 'm3d_bomber_1',
				fileName: 'midnight_bomber_jacket.glb',
				url: '/models/midnight_bomber_jacket.glb',
				format: 'glb',
				sizeBytes: 65896,
				polyCount: 3640,
				storageKind: 'static',
				ready: true
			},
			experienceType: 'both',
			studioStatus: 'published',
			viewsCount: 2190,
			tryOnCount: 495,
			isDemoData: true,
			createdAt: '2026-11-15T12:15:00Z',
			updatedAt: '2026-12-05T10:10:00Z'
		},
		{
			id: 'prod_noir_blazer_03',
			tenantId,
			sku: 'NAM-BZ-309',
			name: 'Architectural Silk-Blend Blazer',
			nameAr: 'بليزر حريري بقصة معمارية',
			description:
				'Double-breasted evening jacket tailored with canvas interlining and subtle matte-satin sheen.',
			descriptionAr:
				'سترة رسمية مزدوجة الأزرار بتفصيل كلاسيكي دقيق ولمعة حريرية هادئة.',
			price: 720,
			discountPrice: null,
			category: 'men',
			sizes: ['S', 'M', 'L', 'XL', 'XXL'],
			colors: [{ id: 'c_blk', name: 'Carbon Black', nameAr: 'أسود كربوني', hex: '#11131a' }],
			stock: 14,
			images: [
				{
					id: 'img_blazer_front',
					viewAngle: 'front',
					url: '/images/product_silk_blazer_1796976518264.jpg',
					fileName: 'architectural-blazer-front.jpg',
					mimeType: 'image/jpeg',
					sizeBytes: 356000,
					width: 1200,
					height: 900,
					isPrimary: true,
					storageKind: 'static'
				}
			],
			model3D: null,
			experienceType: 'virtual_try_on',
			studioStatus: 'ready_for_api',
			viewsCount: 1475,
			tryOnCount: 310,
			isDemoData: true,
			createdAt: '2026-11-18T14:00:00Z',
			updatedAt: '2026-12-05T12:00:00Z'
		},
		{
			id: 'prod_noir_hoodie_04',
			tenantId,
			sku: 'NAM-HD-512',
			name: 'Heavyweight Atelier Knit Hoodie',
			nameAr: 'هودي أتيليه محبوك ثقيل',
			description:
				'Structured boxy-fit fleece pullover engineered with ergonomic raglan sleeves and tonal stitching.',
			descriptionAr:
				'هودي بقصة واسعة مريحة وأكمام راجلان وتفاصيل خياطة بارزة بلون متناغم.',
			price: 310,
			discountPrice: 260,
			category: 'kids',
			sizes: ['XS', 'S', 'M'],
			colors: [
				{ id: 'c_slate', name: 'Deep Slate', nameAr: 'رمادي صخري', hex: '#252936' },
				{ id: 'c_plum', name: 'Violet Mist', nameAr: 'بنفسجي ضبابي', hex: '#7c3aed' }
			],
			stock: 41,
			images: [
				{
					id: 'img_hoodie_front',
					viewAngle: 'front',
					url: '/images/product_knit_hoodie_1796976518676.jpg',
					fileName: 'atelier-hoodie-front.jpg',
					mimeType: 'image/jpeg',
					sizeBytes: 378000,
					width: 1200,
					height: 900,
					isPrimary: true,
					storageKind: 'static'
				}
			],
			model3D: {
				id: 'm3d_hoodie_1',
				fileName: 'atelier_knit_hoodie.glb',
				url: '/models/atelier_knit_hoodie.glb',
				format: 'glb',
				sizeBytes: 85544,
				polyCount: 4120,
				storageKind: 'static',
				ready: true
			},
			experienceType: '3d_viewer',
			studioStatus: 'published',
			viewsCount: 1620,
			tryOnCount: 289,
			isDemoData: true,
			createdAt: '2026-11-20T09:45:00Z',
			updatedAt: '2026-12-06T09:15:00Z'
		},
		{
			id: 'prod_noir_buckle_05',
			tenantId,
			sku: 'NAM-AC-088',
			name: 'Monolith Leather Atelier Belt',
			nameAr: 'حزام جلد مونوليث بإبزيم معدني',
			description:
				'Full-grain Italian calfskin waist belt finished with CNC-milled gunmetal hardware.',
			descriptionAr:
				'حزام جلد طبيعي إيطالي مع إبزيم معدني مصقول باللون الرمادي الداكن.',
			price: 195,
			discountPrice: null,
			category: 'accessories',
			sizes: ['One Size'],
			colors: [{ id: 'c_gm', name: 'Obsidian & Gunmetal', nameAr: 'أسود ومعدني', hex: '#18181f' }],
			stock: 22,
			images: [
				{
					id: 'img_acc_front',
					viewAngle: 'detail',
					url: '/images/product_obsidian_coat_1796976517851.jpg',
					fileName: 'monolith-belt-detail.jpg',
					mimeType: 'image/jpeg',
					sizeBytes: 412000,
					width: 1200,
					height: 900,
					isPrimary: true,
					storageKind: 'static'
				}
			],
			model3D: null,
			experienceType: '3d_viewer',
			studioStatus: 'draft',
			viewsCount: 540,
			tryOnCount: 42,
			isDemoData: true,
			createdAt: '2026-12-01T11:20:00Z',
			updatedAt: '2026-12-06T11:20:00Z'
		}
	];
}

function createDemoOrdersForTenant(tenantId: string): MerchantOrder[] {
	if (tenantId === 'tenant_riyadh_studio') {
		return [
			{
				id: 'ORD-8812',
				tenantId,
				customerName: 'Faisal Al-Harbi',
				productName: 'Sculpted Heavyweight Knit Hoodie',
				productNameAr: 'هودي تريكو ثقيل بتصميم معماري',
				amount: 245,
				status: 'confirmed',
				createdAt: '2026-12-09'
			},
			{
				id: 'ORD-8809',
				tenantId,
				customerName: 'Noura Al-Qahtani',
				productName: 'Matte Silk Double-Breasted Blazer',
				productNameAr: 'بليزر حريري مزدوج الصدر',
				amount: 680,
				status: 'shipped',
				createdAt: '2026-12-08'
			}
		];
	}

	return [
		{
			id: 'ORD-9401',
			tenantId,
			customerName: 'Elena Rossi',
			productName: 'Obsidian Tailored Wool Trench',
			productNameAr: 'معطف ترنش صوف أوابسيديان',
			amount: 740,
			status: 'confirmed',
			createdAt: '2026-12-10'
		},
		{
			id: 'ORD-9398',
			tenantId,
			customerName: 'Karim Mansour',
			productName: 'Midnight Technical Flight Bomber',
			productNameAr: 'جاكيت بومبر تقني كحلي داكن',
			amount: 465,
			status: 'processing',
			createdAt: '2026-12-09'
		},
		{
			id: 'ORD-9392',
			tenantId,
			customerName: 'Sofia Conti',
			productName: 'Architectural Silk-Blend Blazer',
			productNameAr: 'بليزر حريري بقصة معمارية',
			amount: 720,
			status: 'shipped',
			createdAt: '2026-12-08'
		}
	];
}

export function createEmptyProductDraft(): ProductFormDraft {
	return {
		name: '',
		nameAr: '',
		description: '',
		descriptionAr: '',
		price: '',
		discountPrice: '',
		category: 'women',
		sizes: ['S', 'M', 'L'],
		colors: [{ id: 'c_default', name: 'Obsidian', nameAr: 'أوابسيديان', hex: '#141728' }],
		stock: '15',
		experienceType: 'both',
		images: [],
		model3D: null
	};
}

class FashionVerseStore {
	locale = $state<Locale>('en');
	sidebarCollapsed = $state(false);
	mobileDrawerOpen = $state(false);

	session = $state<MerchantSessionInfo | null>(null);
	sessionChecked = $state(false);
	tenants = $state<TenantStore[]>(PUBLIC_DEMO_TENANTS);
	activeTenantId = $state<string>(PUBLIC_DEMO_TENANTS[0].id);

	// Products isolated per verified tenant map — never mixed across stores
	private productsByTenant = $state<Record<string, Product[]>>({});
	private draftsByTenant = $state<Record<string, ProductFormDraft>>({});

	tryOnJobs = $state<TryOnJob[]>([]);
	toasts = $state<ToastMessage[]>([]);
	confirmDialog = $state<ConfirmDialogState>({
		open: false,
		title: '',
		message: '',
		confirmLabel: 'Confirm',
		cancelLabel: 'Cancel'
	});

	private hydrated = false;

	activeTenant = $derived.by(
		() => this.tenants.find((t) => t.id === this.activeTenantId) ?? this.tenants[0]
	);

	products = $derived.by(() => {
		const list = this.productsByTenant[this.activeTenantId];
		if (list) return list;
		return createDemoProductsForTenant(this.activeTenantId);
	});

	orders = $derived.by(() => createDemoOrdersForTenant(this.activeTenantId));

	draft = $derived.by(() => {
		return this.draftsByTenant[this.activeTenantId] ?? createEmptyProductDraft();
	});

	async hydrateClient() {
		if (this.hydrated || typeof window === 'undefined') return;
		this.hydrated = true;

		const savedLocale = window.localStorage.getItem('fv3d:locale');
		if (savedLocale === 'ar' || savedLocale === 'en') {
			this.setLocale(savedLocale);
		}

		await this.syncSessionFromServer();
		await this.ensureTenantHydrated(this.activeTenantId);
	}

	async syncSessionFromServer() {
		if (typeof fetch === 'undefined') return;
		try {
			const res = await fetch('/api/auth/session', { credentials: 'same-origin' });
			if (res.ok) {
				const data = (await res.json()) as {
					authenticated: boolean;
					session: MerchantSessionInfo | null;
					tenants: TenantStore[];
				};
				this.session = data.authenticated ? data.session : null;
				if (data.authenticated && data.session) {
					if (data.tenants.length > 0) {
						this.tenants = data.tenants;
					}
					this.activeTenantId = data.session.activeTenantId;
					await this.fetchServerProductsForActiveTenant();
				} else {
					this.tenants = PUBLIC_DEMO_TENANTS;
				}
			}
		} catch {
			// Preserve offline showcase view if server session probe fails
		} finally {
			this.sessionChecked = true;
		}
	}

	private async fetchServerProductsForActiveTenant() {
		if (!this.session?.authenticated || typeof fetch === 'undefined') return;
		try {
			const res = await fetch('/api/products', { credentials: 'same-origin' });
			if (!res.ok) return;
			const data = (await res.json()) as {
				tenantId: string;
				storageMode: string;
				products: Product[];
			};
			if (data.tenantId !== this.activeTenantId) return;

			const local = loadTenantProducts(this.activeTenantId);
			const demoSeed = createDemoProductsForTenant(this.activeTenantId);

			// Merge server products (source of truth for persisted items) with local IndexedDB items
			const mergedById = new Map<string, Product>();
			for (const p of demoSeed) mergedById.set(p.id, p);
			if (local) {
				for (const p of local) {
					if (p.tenantId === this.activeTenantId) mergedById.set(p.id, p);
				}
			}
			for (const p of data.products) {
				if (p.tenantId === this.activeTenantId) mergedById.set(p.id, p);
			}

			const hydrated = await hydrateProductsMediaUrls(
				this.activeTenantId,
				Array.from(mergedById.values())
			);
			this.productsByTenant[this.activeTenantId] = hydrated;
		} catch {
			// Fallback to local hydrated products
		}
	}

	private async ensureTenantHydrated(tenantId: string) {
		if (!this.productsByTenant[tenantId]) {
			const stored = loadTenantProducts(tenantId);
			const base = stored ?? createDemoProductsForTenant(tenantId);
			this.productsByTenant[tenantId] = base;
			const hydrated = await hydrateProductsMediaUrls(tenantId, base);
			this.productsByTenant[tenantId] = hydrated;
		}
		if (!this.draftsByTenant[tenantId]) {
			const storedDraft = loadTenantDraft(tenantId) ?? createEmptyProductDraft();
			this.draftsByTenant[tenantId] = storedDraft;
			const hydratedDraft = await hydrateDraftMediaUrls(tenantId, storedDraft);
			this.draftsByTenant[tenantId] = hydratedDraft;
		}
	}

	setLocale(next: Locale) {
		this.locale = next;
		if (typeof document !== 'undefined') {
			document.documentElement.lang = next;
			document.documentElement.dir = next === 'ar' ? 'rtl' : 'ltr';
		}
		if (typeof window !== 'undefined') {
			window.localStorage.setItem('fv3d:locale', next);
		}
	}

	toggleLocale() {
		this.setLocale(this.locale === 'en' ? 'ar' : 'en');
	}

	async loginDemoAccount(accountKey: 'noir_owner' | 'qaf_owner' | 'multi_demo') {
		try {
			const res = await fetch('/api/auth/session', {
				method: 'POST',
				credentials: 'same-origin',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ action: 'login_demo', accountKey })
			});
			const data = (await res.json()) as {
				authenticated?: boolean;
				session?: MerchantSessionInfo;
				tenants?: TenantStore[];
				error?: string;
			};
			if (!res.ok || !data.authenticated || !data.session) {
				throw new Error(data.error ?? 'Failed to authenticate merchant session.');
			}

			this.session = data.session;
			if (data.tenants && data.tenants.length > 0) {
				this.tenants = data.tenants;
			}
			this.activeTenantId = data.session.activeTenantId;
			await this.ensureTenantHydrated(this.activeTenantId);
			await this.fetchServerProductsForActiveTenant();

			this.pushToast({
				type: 'success',
				title:
					this.locale === 'ar'
						? `تم تسجيل الدخول: ${data.session.displayName}`
						: `Signed in: ${data.session.displayName}`
			});
		} catch (err) {
			this.pushToast({
				type: 'error',
				title: err instanceof Error ? err.message : 'Sign-in failed'
			});
		}
	}

	async logout() {
		try {
			await fetch('/api/auth/session', {
				method: 'POST',
				credentials: 'same-origin',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ action: 'logout' })
			});
		} finally {
			this.session = null;
			this.tenants = PUBLIC_DEMO_TENANTS;
			this.activeTenantId = PUBLIC_DEMO_TENANTS[0].id;
			await this.ensureTenantHydrated(this.activeTenantId);
			this.pushToast({
				type: 'info',
				title: this.locale === 'ar' ? 'تم تسجيل الخروج' : 'Signed out of merchant session'
			});
		}
	}

	async switchTenant(tenantId: string) {
		if (this.session?.authenticated) {
			const res = await fetch('/api/auth/session', {
				method: 'POST',
				credentials: 'same-origin',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ action: 'switch_tenant', tenantId })
			});
			const data = (await res.json().catch(() => ({}))) as {
				session?: MerchantSessionInfo;
				tenants?: TenantStore[];
				error?: string;
				errorAr?: string;
			};
			if (!res.ok || !data.session) {
				this.pushToast({
					type: 'error',
					title:
						this.locale === 'ar'
							? (data.errorAr ?? data.error ?? 'غير مصرح بالوصول إلى هذا المتجر')
							: (data.error ?? 'Forbidden: you do not own that storefront')
				});
				return;
			}
			this.session = data.session;
			if (data.tenants?.length) this.tenants = data.tenants;
			this.activeTenantId = data.session.activeTenantId;
			await this.ensureTenantHydrated(this.activeTenantId);
			await this.fetchServerProductsForActiveTenant();
		} else {
			// Public storefront showcase preview switching only
			if (!PUBLIC_DEMO_TENANTS.some((t) => t.id === tenantId)) return;
			this.activeTenantId = tenantId;
			await this.ensureTenantHydrated(tenantId);
		}

		const store = this.tenants.find((t) => t.id === tenantId);
		if (store) {
			this.pushToast({
				type: 'info',
				title: this.locale === 'ar' ? `تم التبديل إلى ${store.nameAr}` : `Switched to ${store.name}`
			});
		}
	}

	async createTenantStore(input: {
		name: string;
		nameAr: string;
		city: string;
		cityAr: string;
	}): Promise<TenantStore> {
		if (!this.session?.authenticated) {
			const msg =
				this.locale === 'ar'
					? 'سجّل الدخول بحساب تاجر أولاً لإنشاء متجر جديد.'
					: 'Sign in with a merchant account before creating a storefront.';
			this.pushToast({ type: 'error', title: msg });
			throw new Error(msg);
		}

		const res = await fetch('/api/auth/session', {
			method: 'POST',
			credentials: 'same-origin',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({
				action: 'create_tenant',
				name: input.name,
				nameAr: input.nameAr,
				city: input.city,
				cityAr: input.cityAr
			})
		});
		const data = (await res.json().catch(() => ({}))) as {
			tenant?: TenantStore;
			session?: MerchantSessionInfo;
			tenants?: TenantStore[];
			error?: string;
		};
		if (!res.ok || !data.tenant || !data.session) {
			const msg = data.error ?? 'Failed to create storefront on server.';
			this.pushToast({ type: 'error', title: msg });
			throw new Error(msg);
		}

		this.session = data.session;
		this.tenants = data.tenants ?? [...this.tenants, data.tenant];
		this.activeTenantId = data.tenant.id;
		this.productsByTenant[data.tenant.id] = [];
		saveTenantProducts(data.tenant.id, []);

		this.pushToast({
			type: 'success',
			title:
				this.locale === 'ar'
					? `تم إنشاء المتجر: ${data.tenant.nameAr}`
					: `Created storefront: ${data.tenant.name}`
		});
		return data.tenant;
	}

	updateDraft(patch: Partial<ProductFormDraft>) {
		const current = this.draftsByTenant[this.activeTenantId] ?? createEmptyProductDraft();
		const updated = { ...current, ...patch };
		this.draftsByTenant[this.activeTenantId] = updated;
		try {
			saveTenantDraft(this.activeTenantId, updated);
		} catch (err) {
			const msg =
				err instanceof StorageQuotaError
					? this.locale === 'ar'
						? err.messageAr
						: err.messageEn
					: err instanceof Error
						? err.message
						: 'Draft save failed.';
			this.pushToast({ type: 'error', title: msg });
		}
	}

	resetDraft() {
		const empty = createEmptyProductDraft();
		this.draftsByTenant[this.activeTenantId] = empty;
		clearTenantDraft(this.activeTenantId);
	}

	async addProduct(
		productData: Omit<
			Product,
			'id' | 'tenantId' | 'viewsCount' | 'tryOnCount' | 'createdAt' | 'updatedAt'
		>
	): Promise<Product> {
		if (!this.session?.authenticated) {
			throw new Error(
				this.locale === 'ar'
					? 'يرجى تسجيل الدخول بحساب التاجر أولاً لحفظ المنتجات.'
					: 'Please sign in to a merchant account before saving products.'
			);
		}

		await this.ensureTenantHydrated(this.activeTenantId);
		const now = new Date().toISOString();
		const candidate: Product = {
			...productData,
			id: `prod_${crypto.randomUUID().slice(0, 8)}`,
			tenantId: this.activeTenantId,
			viewsCount: 0,
			tryOnCount: 0,
			createdAt: now,
			updatedAt: now
		};

		// Serialize urls to persistent idb:// or /api/media/ forms for server metadata validation
		const payloadForServer: Product = {
			...candidate,
			images: candidate.images.map((img) =>
				img.mediaId && img.url.startsWith('blob:')
					? { ...img, url: `idb://${img.mediaId}` }
					: img
			),
			model3D:
				candidate.model3D && candidate.model3D.mediaId && candidate.model3D.url.startsWith('blob:')
					? { ...candidate.model3D, url: `idb://${candidate.model3D.mediaId}` }
					: candidate.model3D
		};

		const res = await fetch('/api/products', {
			method: 'POST',
			credentials: 'same-origin',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify(payloadForServer)
		});
		const serverData = (await res.json().catch(() => ({}))) as {
			product?: Product;
			error?: string;
		};
		if (!res.ok) {
			throw new Error(serverData.error ?? `Server rejected product save (${res.status}).`);
		}

		const prev = this.productsByTenant[this.activeTenantId] ?? [];
		const next = [candidate, ...prev];
		saveTenantProducts(this.activeTenantId, next);
		this.productsByTenant[this.activeTenantId] = next;
		this.resetDraft();
		return candidate;
	}

	async updateProduct(productId: string, patch: Partial<Product>): Promise<Product> {
		if (!this.session?.authenticated) {
			throw new Error(
				this.locale === 'ar'
					? 'يرجى تسجيل الدخول بحساب التاجر أولاً لتعديل المنتجات.'
					: 'Please sign in to a merchant account before updating products.'
			);
		}

		await this.ensureTenantHydrated(this.activeTenantId);
		const list = this.productsByTenant[this.activeTenantId] ?? [];
		const idx = list.findIndex((p) => p.id === productId && p.tenantId === this.activeTenantId);
		if (idx === -1) {
			throw new Error(
				this.locale === 'ar'
					? 'المنتج غير موجود في المتجر النشط.'
					: 'Product not found in active storefront.'
			);
		}

		const existing = list[idx];
		const updated: Product = {
			...existing,
			...patch,
			tenantId: this.activeTenantId,
			updatedAt: new Date().toISOString()
		};

		const payloadForServer: Product = {
			...updated,
			images: updated.images.map((img) =>
				img.mediaId && img.url.startsWith('blob:')
					? { ...img, url: `idb://${img.mediaId}` }
					: img
			),
			model3D:
				updated.model3D && updated.model3D.mediaId && updated.model3D.url.startsWith('blob:')
					? { ...updated.model3D, url: `idb://${updated.model3D.mediaId}` }
					: updated.model3D
		};

		const res = await fetch(`/api/products/${encodeURIComponent(productId)}`, {
			method: 'PUT',
			credentials: 'same-origin',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify(payloadForServer)
		});
		if (res.status === 404 && existing.isDemoData) {
			const createRes = await fetch('/api/products', {
				method: 'POST',
				credentials: 'same-origin',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify(payloadForServer)
			});
			if (!createRes.ok) {
				const errBody = (await createRes.json().catch(() => ({}))) as { error?: string };
				throw new Error(errBody.error ?? 'Failed to update product on server.');
			}
		} else if (!res.ok) {
			const errBody = (await res.json().catch(() => ({}))) as { error?: string };
			throw new Error(errBody.error ?? `Failed to update product (${res.status}).`);
		}

		const next = [...list];
		next[idx] = updated;
		saveTenantProducts(this.activeTenantId, next);
		this.productsByTenant[this.activeTenantId] = next;

		// Clean up removed images / removed 3D model from IndexedDB & R2
		const nextImageIds = new Set(updated.images.map((i) => i.id));
		for (const oldImg of existing.images) {
			if (!nextImageIds.has(oldImg.id)) {
				void cleanupOrphanedMediaAsset(oldImg, this.activeTenantId);
			}
		}
		if (existing.model3D && (!updated.model3D || updated.model3D.id !== existing.model3D.id)) {
			void cleanupOrphanedMediaAsset(existing.model3D, this.activeTenantId);
		}

		return updated;
	}

	async deleteProduct(productId: string) {
		if (!this.session?.authenticated) {
			const msg =
				this.locale === 'ar'
					? 'يرجى تسجيل الدخول بحساب التاجر لحذف المنتجات.'
					: 'Please sign in to a merchant account before deleting products.';
			this.pushToast({ type: 'error', title: msg });
			throw new Error(msg);
		}

		await this.ensureTenantHydrated(this.activeTenantId);
		const list = this.productsByTenant[this.activeTenantId] ?? [];
		const target = list.find((p) => p.id === productId && p.tenantId === this.activeTenantId);
		if (!target) return;

		if (!target.isDemoData) {
			const res = await fetch(`/api/products/${encodeURIComponent(productId)}`, {
				method: 'DELETE',
				credentials: 'same-origin'
			});
			if (!res.ok && res.status !== 404) {
				const errBody = (await res.json().catch(() => ({}))) as { error?: string };
				throw new Error(errBody.error ?? 'Failed to delete product.');
			}
		}

		const next = list.filter((p) => !(p.id === productId && p.tenantId === this.activeTenantId));
		saveTenantProducts(this.activeTenantId, next);
		this.productsByTenant[this.activeTenantId] = next;

		for (const img of target.images) {
			void cleanupOrphanedMediaAsset(img, this.activeTenantId);
		}
		if (target.model3D) {
			void cleanupOrphanedMediaAsset(target.model3D, this.activeTenantId);
		}
	}

	getProductById(productId: string): Product | undefined {
		return this.products.find((p) => p.id === productId && p.tenantId === this.activeTenantId);
	}

	recordTryOnJob(job: TryOnJob) {
		this.tryOnJobs = [job, ...this.tryOnJobs];
	}

	pushToast(toast: Omit<ToastMessage, 'id'>) {
		const id = `toast_${crypto.randomUUID().slice(0, 8)}`;
		this.toasts = [...this.toasts, { ...toast, id }];
		setTimeout(() => {
			this.dismissToast(id);
		}, 5000);
	}

	dismissToast(id: string) {
		this.toasts = this.toasts.filter((t) => t.id !== id);
	}

	openConfirm(config: Omit<ConfirmDialogState, 'open'>) {
		this.confirmDialog = { ...config, open: true };
	}

	closeConfirm() {
		this.confirmDialog = { ...this.confirmDialog, open: false };
	}
}

export const appStore = new FashionVerseStore();
