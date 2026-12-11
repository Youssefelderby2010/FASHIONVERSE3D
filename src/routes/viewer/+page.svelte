<script lang="ts">
	import { onMount, untrack } from 'svelte';
	import { page } from '$app/state';
	import type { Model3DAsset } from '$lib/types/fashion';
	import { appStore } from '$lib/stores/app.svelte';
	import { getCopy } from '$lib/i18n/translations';
	import { extractMediaId } from '$lib/services/storage';
	import { resolveMediaObjectUrl } from '$lib/services/mediaDb';

	let copy = $derived(getCopy(appStore.locale));

	let mounted = $state(false);
	let initialId = $derived(page.url.searchParams.get('product') ?? '');
	let selectedProductId = $state('');
	let customAsset = $state<Model3DAsset | null>(null);
	let customModelUrl = $state<string | null>(null);
	let customModelName = $state<string>('');

	function getViewerPrefKey(tenantId: string): string {
		return `fv3d:tenant:${tenantId}:viewerModel`;
	}

	async function hydrateSavedViewerModel(tenantId: string) {
		if (typeof window === 'undefined') return;
		try {
			const raw = window.localStorage.getItem(getViewerPrefKey(tenantId));
			if (!raw) return;
			const saved = JSON.parse(raw) as Model3DAsset;
			const mediaId = extractMediaId(saved.url, saved.mediaId);
			if (mediaId) {
				const resolved = await resolveMediaObjectUrl(mediaId, tenantId);
				if (resolved) {
					customAsset = { ...saved, url: resolved, mediaId };
					customModelUrl = resolved;
					customModelName = saved.fileName;
				}
			} else if (saved.url) {
				customAsset = saved;
				customModelUrl = saved.url;
				customModelName = saved.fileName;
			}
		} catch {
			// Ignore malformed cached viewer asset preference
		}
	}

	function persistCustomViewerModel(asset: Model3DAsset | null, tenantId: string) {
		if (typeof window === 'undefined') return;
		const key = getViewerPrefKey(tenantId);
		if (!asset) {
			window.localStorage.removeItem(key);
			return;
		}
		const serializable: Model3DAsset =
			asset.mediaId && asset.url.startsWith('blob:')
				? { ...asset, url: `idb://${asset.mediaId}`, storageKind: 'indexeddb' }
				: asset;
		try {
			window.localStorage.setItem(key, JSON.stringify(serializable));
		} catch {
			// Ignore localStorage preference failure
		}
	}

	onMount(() => {
		mounted = true;
		if (!initialId) {
			void hydrateSavedViewerModel(appStore.activeTenantId);
		}
	});

	$effect(() => {
		const initId = initialId;
		const list = appStore.products;
		const current = untrack(() => selectedProductId);
		if (initId && !current) {
			selectedProductId = initId;
		} else if (!current && list.length > 0) {
			const withModel = list.find((p) => p.model3D);
			selectedProductId = withModel?.id ?? list[0].id;
		}
	});

	let selectedProduct = $derived(
		appStore.products.find((p) => p.id === selectedProductId) ?? null
	);

	let activeModelUrl = $derived(customModelUrl ?? selectedProduct?.model3D?.url ?? null);
	let activeModelName = $derived(
		customModelUrl
			? customModelName
			: selectedProduct
				? appStore.locale === 'ar'
					? selectedProduct.nameAr || selectedProduct.name
					: selectedProduct.name
				: ''
	);
	const angleOrder = ['front', 'side', 'back', 'detail'] as const;
	let selectedAngle = $state<string>('front');
	let touchStartX = 0;
	let availableImages = $derived.by(() => {
		const productImages = selectedProduct?.images ?? [];
		return angleOrder
			.map((angle) => productImages.find((img) => img.viewAngle === angle))
			.filter((img): img is NonNullable<typeof img> => Boolean(img));
	});
	let activePhoto = $derived(
		availableImages.find((img) => img.viewAngle === selectedAngle) ??
			availableImages.find((img) => img.isPrimary) ??
			availableImages[0] ??
			null
	);
	const angleLabel = (angle: string) => {
		const labels: Record<string, { ar: string; en: string }> = {
			front: { ar: 'أمامي', en: 'Front' },
			side: { ar: 'جانبي', en: 'Side' },
			back: { ar: 'خلفي', en: 'Back' },
			detail: { ar: 'تفاصيل', en: 'Detail' }
		};
		return labels[angle]?.[appStore.locale] ?? angle;
	};
	function movePhoto(direction: -1 | 1) {
		if (availableImages.length < 2) return;
		const currentIndex = Math.max(0, availableImages.findIndex((img) => img.viewAngle === activePhoto?.viewAngle));
		const next = (currentIndex + direction + availableImages.length) % availableImages.length;
		selectedAngle = availableImages[next].viewAngle;
	}
	function handleTouchStart(event: TouchEvent) {
		touchStartX = event.changedTouches[0]?.clientX ?? 0;
	}
	function handleTouchEnd(event: TouchEvent) {
		const endX = event.changedTouches[0]?.clientX ?? touchStartX;
		const delta = endX - touchStartX;
		if (Math.abs(delta) > 45) movePhoto(delta < 0 ? 1 : -1);
	}

</script>

<div class="space-y-6">
	<div class="flex flex-wrap items-end justify-between gap-4 border-b border-white/10 pb-6">
		<div>
			<h1 class="font-display text-2xl font-semibold text-white sm:text-3xl">
				{copy.viewer.title}
			</h1>
			<p class="mt-1 text-sm text-[#9b9ab0]">{copy.viewer.subtitle}</p>
		</div>

		<div class="w-full sm:w-72">
			<label for="viewer-product-select" class="block text-xs font-medium text-[#b4b3c7]">
				{copy.viewer.selectGarment}
			</label>
			<select
				id="viewer-product-select"
				value={selectedProductId}
				onchange={(e) => {
					selectedProductId = (e.currentTarget as HTMLSelectElement).value;
					customAsset = null;
					customModelUrl = null;
					customModelName = '';
					persistCustomViewerModel(null, appStore.activeTenantId);
				}}
				class="mt-1.5 w-full rounded-lg border border-white/10 bg-[#0d0f1a] px-3 py-2.5 text-sm text-white outline-none focus:border-violet-500"
			>
				{#each appStore.products as prod (prod.id)}
					<option value={prod.id}>
						{appStore.locale === 'ar' ? prod.nameAr || prod.name : prod.name}
						{prod.model3D ? ' (GLB)' : ' (No 3D)'}
					</option>
				{/each}
			</select>
		</div>
	</div>

	{#if activeModelUrl}
		{#if mounted}
			{#await import('$lib/components/viewer3d/FashionModelViewer.svelte')}
				<div class="flex h-[520px] items-center justify-center rounded-2xl border border-white/10 bg-[#070811] text-xs text-[#9b9ab0]">
					{copy.viewer.loadingModel}
				</div>
			{:then mod}
				{@const FashionModelViewer = mod.default}
				<FashionModelViewer
					modelUrl={activeModelUrl}
					modelName={activeModelName}
					onSelectSampleGlb={() => {
						customAsset = null;
						customModelUrl = '/models/obsidian_trench_coat.glb';
						customModelName = 'Sample: Obsidian Tailored Wool Trench (GLB)';
					}}
					onUploadLocalGlb={(asset) => {
						customAsset = asset;
						customModelUrl = asset.url;
						customModelName = asset.fileName;
						persistCustomViewerModel(asset, appStore.activeTenantId);
					}}
				/>
			{/await}
		{:else}
			<div class="flex h-[520px] items-center justify-center rounded-2xl border border-white/10 bg-[#070811] text-xs text-[#9b9ab0]">
				{copy.viewer.loadingModel}
			</div>
		{/if}
	{:else if activePhoto}
		<section class="overflow-hidden rounded-2xl border border-white/10 bg-[#070811]">
			<div class="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 p-4 sm:p-5">
				<div>
					<h2 class="text-sm font-semibold text-white">{appStore.locale === 'ar' ? 'استعراض المنتج من عدة زوايا' : 'Multi-angle product preview'}</h2>
					<p class="mt-1 text-xs text-[#9b9ab0]">{appStore.locale === 'ar' ? 'اسحب الصورة يمينًا أو يسارًا، أو اختر زاوية العرض.' : 'Swipe left or right, or choose a viewing angle.'}</p>
				</div>
				<span class="rounded-full border border-violet-500/30 bg-violet-500/10 px-3 py-1 text-[11px] font-medium text-violet-200">{availableImages.length} {appStore.locale === 'ar' ? 'زوايا متاحة' : 'angles available'}</span>
			</div>
			<div class="relative mx-auto flex min-h-[320px] max-h-[640px] items-center justify-center bg-gradient-to-br from-[#171a2e] to-[#070811] p-3 sm:min-h-[480px] sm:p-8"
				on:touchstart={handleTouchStart}
				on:touchend={handleTouchEnd}
			>
				<img src={activePhoto.url} alt={`${activeModelName} — ${angleLabel(activePhoto.viewAngle)}`} class="max-h-[580px] w-full select-none object-contain" draggable="false" />
				{#if availableImages.length > 1}
					<button type="button" aria-label={appStore.locale === 'ar' ? 'الزاوية السابقة' : 'Previous angle'} onclick={() => movePhoto(-1)} class="absolute left-3 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-white/15 bg-black/55 text-xl text-white backdrop-blur hover:bg-violet-600">‹</button>
					<button type="button" aria-label={appStore.locale === 'ar' ? 'الزاوية التالية' : 'Next angle'} onclick={() => movePhoto(1)} class="absolute right-3 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-white/15 bg-black/55 text-xl text-white backdrop-blur hover:bg-violet-600">›</button>
				{/if}
			</div>
			<div class="flex flex-wrap items-center justify-center gap-2 border-t border-white/10 p-4">
				{#each availableImages as img (img.id)}
					<button type="button" onclick={() => (selectedAngle = img.viewAngle)} aria-pressed={activePhoto.id === img.id} class="min-h-10 rounded-lg border px-4 py-2 text-xs font-medium transition-colors {activePhoto.id === img.id ? 'border-violet-400 bg-violet-600 text-white' : 'border-white/10 bg-[#141728] text-[#b4b3c7] hover:border-violet-500/50'}">
						{angleLabel(img.viewAngle)}
					</button>
				{/each}
			</div>
			<p class="px-4 pb-4 text-center text-[11px] text-[#807f99]">{appStore.locale === 'ar' ? 'هذه معاينة صور متعددة الزوايا. للحصول على دوران ثلاثي الأبعاد حقيقي، ارفع ملف GLB للمنتج.' : 'This is a multi-angle photo preview. Upload a GLB model for true interactive 3D.'}</p>
		</section>
	{:else}
		<div class="flex min-h-[420px] flex-col items-center justify-center rounded-2xl border border-dashed border-white/15 bg-[#070811] p-8 text-center">
			<div class="flex h-14 w-14 items-center justify-center rounded-2xl bg-violet-600/15 text-2xl text-violet-300">◇</div>
			<h2 class="mt-4 text-base font-semibold text-white">{appStore.locale === 'ar' ? 'لا توجد صور لهذا المنتج بعد' : 'No product photos yet'}</h2>
			<p class="mt-2 max-w-md text-sm leading-6 text-[#9b9ab0]">{appStore.locale === 'ar' ? 'أضف صورًا أمامية وجانبية وخلفية من لوحة المنتجات لعرضها هنا.' : 'Add front, side and back photos from the product editor to preview them here.'}</p>
			<a href="/products/new" class="mt-5 inline-flex min-h-10 items-center rounded-lg bg-violet-600 px-4 py-2 text-xs font-semibold text-white hover:bg-violet-500">{appStore.locale === 'ar' ? 'إضافة منتج وصور' : 'Add product photos'}</a>
		</div>
	{/if}

	<p class="text-xs text-[#807f99]">{copy.viewer.controlsHint}</p>
</div>
