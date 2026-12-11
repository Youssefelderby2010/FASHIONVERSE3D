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

	{#if mounted}
		{#await import('$lib/components/viewer3d/FashionModelViewer.svelte')}
			<div
				class="flex h-[520px] items-center justify-center rounded-2xl border border-white/10 bg-[#070811] text-xs text-[#9b9ab0]"
			>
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
		<div
			class="flex h-[520px] items-center justify-center rounded-2xl border border-white/10 bg-[#070811] text-xs text-[#9b9ab0]"
		>
			{copy.viewer.loadingModel}
		</div>
	{/if}

	<p class="text-xs text-[#807f99]">{copy.viewer.controlsHint}</p>
</div>
