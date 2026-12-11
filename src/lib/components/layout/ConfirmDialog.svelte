<script lang="ts">
	import { AlertTriangle, X } from '@lucide/svelte';
	import { appStore } from '$lib/stores/app.svelte';

	function handleConfirm() {
		const cb = appStore.confirmDialog.onConfirm;
		appStore.closeConfirm();
		cb?.();
	}
</script>

{#if appStore.confirmDialog.open}
	<div
		class="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
		role="dialog"
		aria-modal="true"
		aria-labelledby="confirm-dialog-title"
	>
		<div class="w-full max-w-md rounded-2xl border border-white/10 bg-[#0d0f1a] p-6 shadow-2xl">
			<div class="flex items-start justify-between gap-4">
				<div class="flex items-center gap-3">
					<div
						class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-500/15 text-rose-400"
					>
						<AlertTriangle class="h-5 w-5" />
					</div>
					<h2 id="confirm-dialog-title" class="text-lg font-semibold text-white">
						{appStore.confirmDialog.title}
					</h2>
				</div>
				<button
					type="button"
					onclick={() => appStore.closeConfirm()}
					class="rounded-lg p-1.5 text-[#9b9ab0] hover:bg-white/10 hover:text-white"
					aria-label="Close dialog"
				>
					<X class="h-4 w-4" />
				</button>
			</div>

			<p class="mt-4 text-sm leading-relaxed text-[#b4b3c7]">
				{appStore.confirmDialog.message}
			</p>

			<div class="mt-6 flex items-center justify-end gap-3">
				<button
					type="button"
					onclick={() => appStore.closeConfirm()}
					class="min-h-10 rounded-lg border border-white/10 px-4 py-2 text-sm font-medium text-[#d8d7e8] transition-colors hover:bg-white/5 whitespace-nowrap shrink-0"
				>
					{appStore.confirmDialog.cancelLabel}
				</button>
				<button
					type="button"
					onclick={handleConfirm}
					class="min-h-10 rounded-lg px-4 py-2 text-sm font-medium text-white transition-colors whitespace-nowrap shrink-0 {appStore
						.confirmDialog.destructive
						? 'bg-rose-600 hover:bg-rose-500'
						: 'bg-violet-600 hover:bg-violet-500'}"
				>
					{appStore.confirmDialog.confirmLabel}
				</button>
			</div>
		</div>
	</div>
{/if}
