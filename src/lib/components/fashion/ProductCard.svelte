<script lang="ts">
	import { Box, Shirt } from '@lucide/svelte';
	import type { Product } from '$lib/types/fashion';
	import { appStore } from '$lib/stores/app.svelte';
	import { getCopy } from '$lib/i18n/translations';

	let { product }: { product: Product } = $props();

	let copy = $derived(getCopy(appStore.locale));
	let imageError = $state(false);

	let primaryImage = $derived(
		product.images.find((img) => img.isPrimary) ?? product.images[0] ?? null
	);
	let displayName = $derived(appStore.locale === 'ar' ? product.nameAr || product.name : product.name);
	let categoryLabel = $derived(copy.home.categories[product.category]);
</script>

<article
	class="group flex flex-col overflow-hidden rounded-xl border border-white/10 bg-[#0d0f1a] transition-transform duration-200 hover:-translate-y-0.5 hover:border-violet-500/40"
>
	<div class="relative aspect-[4/3] w-full overflow-hidden bg-[#131626]">
		{#if primaryImage && !imageError}
			<img
				src={primaryImage.url}
				alt={displayName}
				referrerPolicy="no-referrer"
				onerror={() => (imageError = true)}
				class="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
			/>
		{:else}
			<div
				class="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-[#16192c] to-[#0b0d18] p-4 text-center"
			>
				<Shirt class="h-8 w-8 text-violet-400/70" />
				<span class="mt-2 text-xs text-[#9b9ab0]">{displayName}</span>
			</div>
		{/if}
		<div
			class="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-[#0d0f1a] via-[#0d0f1a]/40 to-transparent"
		></div>
	</div>

	<div class="flex flex-1 flex-col justify-between p-5">
		<div>
			<!-- Unboxed metadata with typographic separators -->
			<div class="flex items-center gap-2 text-xs text-[#9b9ab0]">
				<span>{categoryLabel}</span>
				<span aria-hidden="true">·</span>
				<span>{product.images.length} {appStore.locale === 'ar' ? 'صور' : 'views'}</span>
				{#if product.model3D}
					<span aria-hidden="true">·</span>
					<span class="text-violet-300">GLB 3D</span>
				{/if}
			</div>

			<h3 class="mt-2 line-clamp-1 text-base font-semibold text-white">
				{displayName}
			</h3>

			<div class="mt-2 flex items-baseline gap-2.5 tabular-nums">
				{#if product.discountPrice !== null && product.discountPrice < product.price}
					<span class="text-base font-semibold text-white">${product.discountPrice}</span>
					<span class="text-xs text-[#807f99] line-through">${product.price}</span>
				{:else}
					<span class="text-base font-semibold text-white">${product.price}</span>
				{/if}
				<span class="text-xs text-[#807f99]">· {product.stock} {copy.common.inStock}</span>
			</div>
		</div>

		<div class="mt-5 flex items-center gap-2.5 border-t border-white/10 pt-4">
			<a
				href="/viewer?product={product.id}"
				class="inline-flex min-h-10 flex-1 items-center justify-center gap-1.5 rounded-lg border border-white/10 bg-[#141728] px-3 py-2 text-xs font-medium text-white transition-colors hover:border-violet-500/50 hover:bg-violet-600/15 whitespace-nowrap"
			>
				<Box class="h-3.5 w-3.5 text-violet-400" />
				{copy.common.view3d}
			</a>
			<a
				href="/try-on?product={product.id}"
				class="inline-flex min-h-10 flex-1 items-center justify-center gap-1.5 rounded-lg bg-violet-600 px-3 py-2 text-xs font-medium text-white transition-colors hover:bg-violet-500 whitespace-nowrap"
			>
				<Shirt class="h-3.5 w-3.5" />
				{copy.common.tryOnAction}
			</a>
		</div>
	</div>
</article>
