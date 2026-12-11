<script lang="ts">
	import '../app.css';
	import { onMount } from 'svelte';
	import type { Snippet } from 'svelte';
	import { appStore } from '$lib/stores/app.svelte';
	import { getCopy } from '$lib/i18n/translations';
	import Sidebar from '$lib/components/layout/Sidebar.svelte';
	import TopNav from '$lib/components/layout/TopNav.svelte';
	import ToastHost from '$lib/components/layout/ToastHost.svelte';
	import ConfirmDialog from '$lib/components/layout/ConfirmDialog.svelte';

	let { children }: { children: Snippet } = $props();
	let copy = $derived(getCopy(appStore.locale));

	onMount(() => {
		appStore.hydrateClient();
	});
</script>

<svelte:head>
	<title>FASHIONVERSE 3D — {copy.slogan}</title>
</svelte:head>

<div class="flex min-h-screen w-full bg-[#06070d] text-[#f3f2f8]">
	<Sidebar />

	<div class="flex min-w-0 flex-1 flex-col">
		<TopNav />

		<main class="flex-1 px-4 py-6 sm:px-6 lg:px-10 lg:py-8">
			<div class="mx-auto w-full max-w-[1280px]">
				{@render children()}
			</div>
		</main>

		<footer class="border-t border-white/10 bg-[#06070d] px-4 py-6 sm:px-6 lg:px-10">
			<div
				class="mx-auto flex w-full max-w-[1280px] flex-wrap items-center justify-between gap-4 text-xs text-[#807f99]"
			>
				<div class="flex items-center gap-2">
					<span class="font-display font-semibold text-white">FASHIONVERSE 3D</span>
					<span aria-hidden="true">·</span>
					<span>{copy.slogan}</span>
				</div>
				<div class="flex flex-wrap items-center gap-4">
					<a href="/viewer" class="hover:text-white">{copy.nav.viewer}</a>
					<a href="/try-on" class="hover:text-white">{copy.nav.tryOn}</a>
					<a href="/studio" class="hover:text-white">{copy.nav.studio}</a>
					<a href="/dashboard" class="hover:text-white">{copy.nav.dashboard}</a>
				</div>
			</div>
		</footer>
	</div>
</div>

<ToastHost />
<ConfirmDialog />
