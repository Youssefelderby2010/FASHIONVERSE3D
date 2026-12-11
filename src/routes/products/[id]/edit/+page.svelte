<script lang="ts">
	import { page } from '$app/state';
	import { appStore } from '$lib/stores/app.svelte';
	import { getCopy } from '$lib/i18n/translations';
	import ProductForm from '$lib/components/products/ProductForm.svelte';

	let copy = $derived(getCopy(appStore.locale));
	let product = $derived(appStore.getProductById(page.params.id ?? ''));
</script>

{#if product}
	<ProductForm mode="edit" existingProduct={product} />
{:else}
	<div class="rounded-2xl border border-white/10 bg-[#0d0f1a] p-10 text-center">
		<h1 class="text-lg font-semibold text-white">
			{appStore.locale === 'ar' ? 'المنتج غير موجود في هذا المتجر' : 'Product not found in active store'}
		</h1>
		<p class="mt-2 text-sm text-[#9b9ab0]">
			{appStore.locale === 'ar'
				? 'ربما تم حذفه أو أنه ينتمي إلى متجر آخر (Tenant Isolation).'
				: 'It may have been deleted or belongs to a different isolated store tenant.'}
		</p>
		<a
			href="/dashboard"
			class="mt-5 inline-flex min-h-10 items-center rounded-lg bg-violet-600 px-4 py-2 text-xs font-semibold text-white hover:bg-violet-500"
		>
			{copy.nav.dashboard}
		</a>
	</div>
{/if}
