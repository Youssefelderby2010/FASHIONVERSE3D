<script lang="ts">
	import { page } from '$app/state';
	import { appStore } from '$lib/stores/app.svelte';
	import { getCopy } from '$lib/i18n/translations';
	import TryOnPanel from '$lib/components/fashion/TryOnPanel.svelte';

	let copy = $derived(getCopy(appStore.locale));
	let productId = $derived(page.url.searchParams.get('product') ?? '');
</script>

<div class="space-y-6">
	<div class="border-b border-white/10 pb-6">
		<h1 class="font-display text-2xl font-semibold text-white sm:text-3xl">{copy.tryOn.title}</h1>
		<p class="mt-1 text-sm text-[#9b9ab0]">{copy.tryOn.subtitle}</p>
	</div>

	<TryOnPanel initialProductId={productId} />
</div>
