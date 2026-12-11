<script lang="ts">
	import type { ProductCategory } from '$lib/types/fashion';
	import { appStore } from '$lib/stores/app.svelte';
	import { getCopy } from '$lib/i18n/translations';

	export type CategoryFilterValue = 'all' | ProductCategory;

	let {
		selected,
		onSelect
	}: {
		selected: CategoryFilterValue;
		onSelect: (value: CategoryFilterValue) => void;
	} = $props();

	let copy = $derived(getCopy(appStore.locale));

	const options = $derived<Array<{ value: CategoryFilterValue; label: string }>>([
		{ value: 'all', label: copy.home.categories.all },
		{ value: 'men', label: copy.home.categories.men },
		{ value: 'women', label: copy.home.categories.women },
		{ value: 'kids', label: copy.home.categories.kids },
		{ value: 'accessories', label: copy.home.categories.accessories }
	]);
</script>

<div
	class="inline-flex flex-wrap items-center gap-1 rounded-xl border border-white/10 bg-[#0d0f1a] p-1"
	role="tablist"
	aria-label={copy.home.categoriesTitle}
>
	{#each options as opt (opt.value)}
		<button
			type="button"
			role="tab"
			aria-selected={selected === opt.value}
			onclick={() => onSelect(opt.value)}
			class="min-h-9 rounded-lg px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 {selected ===
			opt.value
				? 'bg-violet-600 text-white'
				: 'text-[#b4b3c7] hover:bg-white/5 hover:text-white'}"
		>
			{opt.label}
		</button>
	{/each}
</div>
