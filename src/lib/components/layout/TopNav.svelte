<script lang="ts">
	import { Menu, Globe } from '@lucide/svelte';
	import { appStore } from '$lib/stores/app.svelte';
	import { getCopy } from '$lib/i18n/translations';

	let copy = $derived(getCopy(appStore.locale));
</script>

<header
	class="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-white/10 bg-[#06070d]/95 px-4 sm:px-6 lg:px-8"
>
	<div class="flex items-center gap-3 min-w-0">
		<button
			type="button"
			onclick={() => (appStore.mobileDrawerOpen = true)}
			class="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-white/10 text-[#d8d7e8] hover:bg-white/5 lg:hidden"
			aria-label="Open navigation menu"
		>
			<Menu class="h-5 w-5" />
		</button>
		<a
			href="/"
			class="font-display text-base font-semibold tracking-tight text-white whitespace-nowrap shrink-0 lg:hidden"
		>
			FASHIONVERSE 3D
		</a>
		<nav class="hidden md:flex items-center gap-6 text-sm text-[#b4b3c7]">
			<a
				href="/"
				class="hover:text-white transition-colors whitespace-nowrap shrink-0"
			>
				{copy.nav.home}
			</a>
			<a
				href="/viewer"
				class="hover:text-white transition-colors whitespace-nowrap shrink-0"
			>
				{copy.nav.viewer}
			</a>
			<a
				href="/try-on"
				class="hover:text-white transition-colors whitespace-nowrap shrink-0"
			>
				{copy.nav.tryOn}
			</a>
			<a
				href="/studio"
				class="hover:text-white transition-colors whitespace-nowrap shrink-0"
			>
				{copy.nav.studio}
			</a>
			<a
				href="/dashboard"
				class="hover:text-white transition-colors whitespace-nowrap shrink-0"
			>
				{copy.nav.dashboard}
			</a>
		</nav>
	</div>

	<div class="flex items-center gap-2.5 shrink-0">
		<button
			type="button"
			onclick={() => appStore.toggleLocale()}
			class="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-white/10 px-3 py-2 text-xs font-medium text-[#d8d7e8] transition-colors hover:border-violet-500/40 hover:text-white whitespace-nowrap shrink-0"
		>
			<Globe class="h-3.5 w-3.5 text-violet-400" />
			{copy.common.languageToggle}
		</button>
		<a
			href="/products/new"
			class="hidden sm:inline-flex min-h-10 items-center rounded-lg bg-violet-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-violet-500 whitespace-nowrap shrink-0"
		>
			{copy.nav.addProduct}
		</a>
	</div>
</header>
