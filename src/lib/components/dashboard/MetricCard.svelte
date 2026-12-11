<script lang="ts">
	let {
		label,
		value,
		hint = ''
	}: {
		label: string;
		value: string | number;
		hint?: string;
	} = $props();
</script>

<div class="rounded-xl border border-white/10 bg-[#0d0f1a] p-5">
	<p class="text-xs font-medium text-[#9b9ab0]">{label}</p>
	<p class="mt-2 font-display text-2xl font-semibold tabular-nums text-white sm:text-3xl">
		{value}
	</p>
	{#if hint}
		<p class="mt-1.5 text-xs text-[#807f99]">{hint}</p>
	{/if}
</div>
