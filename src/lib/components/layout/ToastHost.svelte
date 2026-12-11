<script lang="ts">
	import { CheckCircle2, AlertTriangle, Info, X, AlertCircle } from '@lucide/svelte';
	import { appStore } from '$lib/stores/app.svelte';
</script>

{#if appStore.toasts.length > 0}
	<div
		class="fixed bottom-4 end-4 z-50 flex w-[calc(100vw-2rem)] max-w-sm flex-col gap-2.5 pointer-events-none"
		aria-live="polite"
	>
		{#each appStore.toasts as toast (toast.id)}
			<div
				class="pointer-events-auto flex items-start gap-3 rounded-xl border border-white/10 bg-[#101322]/95 p-3.5 shadow-2xl transition-all duration-200"
				role="status"
			>
				<div class="mt-0.5 shrink-0">
					{#if toast.type === 'success'}
						<CheckCircle2 class="h-4 w-4 text-emerald-400" />
					{:else if toast.type === 'error'}
						<AlertCircle class="h-4 w-4 text-rose-400" />
					{:else if toast.type === 'warning'}
						<AlertTriangle class="h-4 w-4 text-amber-400" />
					{:else}
						<Info class="h-4 w-4 text-violet-400" />
					{/if}
				</div>
				<div class="min-w-0 flex-1">
					<p class="text-sm font-medium text-white">{toast.title}</p>
					{#if toast.description}
						<p class="mt-0.5 text-xs text-[#9b9ab0]">{toast.description}</p>
					{/if}
				</div>
				<button
					type="button"
					onclick={() => appStore.dismissToast(toast.id)}
					class="rounded-md p-1 text-[#9b9ab0] transition-colors hover:bg-white/10 hover:text-white"
					aria-label="Dismiss notification"
				>
					<X class="h-3.5 w-3.5" />
				</button>
			</div>
		{/each}
	</div>
{/if}
