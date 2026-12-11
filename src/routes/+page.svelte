<script lang="ts">
	import { Box, Shirt, ArrowUpRight, Sparkles, Layers } from '@lucide/svelte';
	import { appStore } from '$lib/stores/app.svelte';
	import { getCopy } from '$lib/i18n/translations';
	import ProductCard from '$lib/components/fashion/ProductCard.svelte';
	import CategoryFilter, {
		type CategoryFilterValue
	} from '$lib/components/fashion/CategoryFilter.svelte';

	let copy = $derived(getCopy(appStore.locale));
	let selectedCategory = $state<CategoryFilterValue>('all');
	let heroViewerActivated = $state(false);
	let heroImageFailed = $state(false);
	let tryOnPreviewFailed = $state(false);

	let filteredProducts = $derived.by(() => {
		const list = appStore.products;
		if (selectedCategory === 'all') return list;
		return list.filter((p) => p.category === selectedCategory);
	});
</script>

<div class="space-y-16 pb-10">
	<!-- Hero Section -->
	<section class="grid grid-cols-1 items-stretch gap-8 lg:grid-cols-12">
		<div class="flex flex-col justify-between rounded-2xl border border-white/10 bg-[#0d0f1a] p-6 sm:p-10 lg:col-span-6">
			<div>
				<p class="text-xs font-medium tracking-wide text-violet-400">
					{copy.home.eyebrow}
				</p>
				<h1
					class="mt-4 font-display text-3xl font-semibold leading-tight text-white sm:text-5xl"
					style="text-wrap: balance;"
				>
					{copy.home.heroTitle}
				</h1>
				<p class="mt-4 max-w-xl text-sm leading-relaxed text-[#b4b3c7] sm:text-base">
					{copy.home.heroSubtitle}
				</p>
			</div>

			<div class="mt-8 flex flex-wrap items-center gap-3">
				<a
					href="/dashboard"
					class="inline-flex min-h-11 items-center gap-2 rounded-lg bg-violet-600 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-violet-500 whitespace-nowrap"
				>
					{copy.home.primaryCta}
					<ArrowUpRight class="h-4 w-4" />
				</a>
				<a
					href="/viewer"
					class="inline-flex min-h-11 items-center gap-2 rounded-lg border border-white/15 bg-[#141728] px-5 py-2.5 text-sm font-medium text-white transition-colors hover:border-violet-500/50 whitespace-nowrap"
				>
					<Box class="h-4 w-4 text-violet-400" />
					{copy.home.secondaryCta}
				</a>
			</div>
		</div>

		<div class="relative min-h-[300px] overflow-hidden rounded-2xl border border-white/10 bg-[#0d0f1a] lg:col-span-6">
			{#if !heroImageFailed}
				<img
					src="/images/hero_fashion_atelier_1796976518160.jpg"
					alt="FASHIONVERSE 3D Editorial Studio"
					referrerPolicy="no-referrer"
					onerror={() => (heroImageFailed = true)}
					class="h-full w-full object-cover"
				/>
			{:else}
				<div
					class="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#141728] to-[#080a14] p-8"
				>
					<span class="font-display text-2xl font-semibold text-white">FASHIONVERSE 3D</span>
				</div>
			{/if}
			<div
				class="pointer-events-none absolute inset-x-0 bottom-0 flex items-end justify-between bg-gradient-to-t from-[#06070d]/95 via-[#06070d]/50 to-transparent p-6"
			>
				<div>
					<p class="font-display text-sm font-semibold text-white">{copy.slogan}</p>
					<p class="mt-0.5 text-xs text-[#b4b3c7]">
						{appStore.locale === 'ar' ? appStore.activeTenant.nameAr : appStore.activeTenant.name}
					</p>
				</div>
			</div>
		</div>
	</section>

	<!-- Showcase Split: Lazy 3D Fashion Viewer + Virtual Try-On Architecture -->
	<section class="grid grid-cols-1 gap-6 lg:grid-cols-12">
		<!-- 3D Viewer Lazy Showcase -->
		<div class="rounded-2xl border border-white/10 bg-[#0d0f1a] p-6 lg:col-span-7">
			<div class="flex flex-wrap items-start justify-between gap-4">
				<div>
					<h2 class="font-display text-xl font-semibold text-white">
						{copy.home.viewerSectionTitle}
					</h2>
					<p class="mt-1.5 max-w-xl text-sm text-[#9b9ab0]">
						{copy.home.viewerSectionDesc}
					</p>
				</div>
				<a
					href="/viewer"
					class="inline-flex min-h-9 items-center gap-1.5 text-xs font-medium text-violet-400 hover:text-violet-300 whitespace-nowrap"
				>
					{copy.nav.viewer}
					<ArrowUpRight class="h-3.5 w-3.5" />
				</a>
			</div>

			<div class="mt-5">
				{#if heroViewerActivated}
					{#await import('$lib/components/viewer3d/FashionModelViewer.svelte') then mod}
						{@const Viewer = mod.default}
						<Viewer
							compact={true}
							modelUrl="/models/obsidian_trench_coat.glb"
							modelName="Obsidian Tailored Wool Trench (GLB)"
						/>
					{/await}
				{:else}
					<div
						class="relative flex h-[340px] flex-col items-center justify-center overflow-hidden rounded-xl border border-white/10 bg-[#080a14] p-6 text-center"
					>
						<div
							class="flex h-14 w-14 items-center justify-center rounded-2xl border border-violet-500/30 bg-violet-600/15 text-violet-300"
						>
							<Box class="h-7 w-7" />
						</div>
						<p class="mt-4 text-sm font-medium text-white">
							{appStore.locale === 'ar'
								? 'التحميل الكسول لمجسمات GLB نشط — اضغط لتحميل المجسم التفاعلي'
								: 'Lazy-loaded Three.js WebGL Engine — Click to load GLB model'}
						</p>
						<p class="mt-1.5 max-w-md text-xs text-[#9b9ab0]">
							{appStore.locale === 'ar'
								? 'يتم تحميل ملفات GLB فقط عند طلب المستخدم للحفاظ على سرعة الصفحة.'
								: 'GLB assets are fetched only on explicit demand to keep storefront initial load instant.'}
						</p>
						<button
							type="button"
							onclick={() => (heroViewerActivated = true)}
							class="mt-5 inline-flex min-h-10 items-center gap-2 rounded-lg bg-violet-600 px-5 py-2 text-xs font-semibold text-white transition-colors hover:bg-violet-500"
						>
							<Box class="h-4 w-4" />
							{appStore.locale === 'ar' ? 'تشغيل العارض التفاعلي الآن' : 'Load Interactive 3D Garment'}
						</button>
					</div>
				{/if}
			</div>
		</div>

		<!-- Virtual Try-On Card -->
		<div class="flex flex-col justify-between rounded-2xl border border-white/10 bg-[#0d0f1a] p-6 lg:col-span-5">
			<div>
				<h2 class="font-display text-xl font-semibold text-white">
					{copy.home.tryOnSectionTitle}
				</h2>
				<p class="mt-1.5 text-sm leading-relaxed text-[#9b9ab0]">
					{copy.home.tryOnSectionDesc}
				</p>

				<div class="mt-5 overflow-hidden rounded-xl border border-white/10 bg-[#131626] aspect-[4/3]">
					{#if !tryOnPreviewFailed}
						<img
							src="/images/tryon_model_portrait_1796976518846.jpg"
							alt="Virtual Try-On Reference Studio Pose"
							referrerPolicy="no-referrer"
							onerror={() => (tryOnPreviewFailed = true)}
							class="h-full w-full object-cover object-top"
						/>
					{:else}
						<div class="flex h-full items-center justify-center">
							<Shirt class="h-8 w-8 text-violet-400" />
						</div>
					{/if}
				</div>
			</div>

			<div class="mt-5 flex flex-wrap items-center gap-3">
				<a
					href="/try-on"
					class="inline-flex min-h-10 flex-1 items-center justify-center gap-2 rounded-lg bg-violet-600 px-4 py-2 text-xs font-semibold text-white hover:bg-violet-500 whitespace-nowrap"
				>
					<Shirt class="h-4 w-4" />
					{copy.nav.tryOn}
				</a>
				<a
					href="/studio"
					class="inline-flex min-h-10 flex-1 items-center justify-center gap-2 rounded-lg border border-white/15 bg-[#141728] px-4 py-2 text-xs font-medium text-white hover:border-violet-500/50 whitespace-nowrap"
				>
					<Sparkles class="h-4 w-4 text-violet-400" />
					{copy.nav.studio}
				</a>
			</div>
		</div>
	</section>

	<!-- Latest Products & Categories -->
	<section class="space-y-6">
		<div class="flex flex-wrap items-end justify-between gap-4 border-b border-white/10 pb-5">
			<div>
				<h2 class="font-display text-2xl font-semibold text-white">
					{copy.home.latestProductsTitle}
				</h2>
				<p class="mt-1 text-sm text-[#9b9ab0]">{copy.home.latestProductsSubtitle}</p>
			</div>

			<CategoryFilter
				selected={selectedCategory}
				onSelect={(val) => (selectedCategory = val)}
			/>
		</div>

		{#if filteredProducts.length > 0}
			<div class="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
				{#each filteredProducts as product (product.id)}
					<ProductCard {product} />
				{/each}
			</div>
		{:else}
			<div class="rounded-2xl border border-white/10 bg-[#0d0f1a] p-10 text-center">
				<Layers class="mx-auto h-8 w-8 text-[#807f99]" />
				<p class="mt-3 text-sm font-medium text-white">{copy.dashboard.emptyProducts}</p>
				<a
					href="/products/new"
					class="mt-4 inline-flex min-h-10 items-center rounded-lg bg-violet-600 px-4 py-2 text-xs font-semibold text-white hover:bg-violet-500"
				>
					{copy.dashboard.emptyProductsAction}
				</a>
			</div>
		{/if}
	</section>

	<!-- How It Works -->
	<section class="space-y-6">
		<h2 class="font-display text-2xl font-semibold text-white">{copy.home.howItWorksTitle}</h2>
		<div class="grid grid-cols-1 gap-6 md:grid-cols-3">
			{#each copy.home.steps as step (step.num)}
				<div class="rounded-2xl border border-white/10 bg-[#0d0f1a] p-6">
					<span class="font-mono text-xs font-semibold text-violet-400">{step.num}</span>
					<h3 class="mt-3 text-base font-semibold text-white">{step.title}</h3>
					<p class="mt-2 text-sm leading-relaxed text-[#9b9ab0]">{step.desc}</p>
				</div>
			{/each}
		</div>
	</section>

	<!-- Merchant Store Call To Action -->
	<section
		class="flex flex-col items-start justify-between gap-6 rounded-2xl border border-violet-500/30 bg-[#111226] p-6 sm:flex-row sm:items-center sm:p-8"
	>
		<div>
			<h2 class="font-display text-2xl font-semibold text-white">
				{copy.home.merchantCtaTitle}
			</h2>
			<p class="mt-1.5 max-w-xl text-sm text-[#b4b3c7]">{copy.home.merchantCtaDesc}</p>
		</div>
		<a
			href="/dashboard"
			class="inline-flex min-h-11 items-center gap-2 rounded-lg bg-violet-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-violet-500 whitespace-nowrap shrink-0"
		>
			{copy.home.merchantCtaButton}
			<ArrowUpRight class="h-4 w-4" />
		</a>
	</section>
</div>
