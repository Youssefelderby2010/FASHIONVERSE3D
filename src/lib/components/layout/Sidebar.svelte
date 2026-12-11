<script lang="ts">
	import { page } from '$app/state';
	import {
		Store,
		LayoutDashboard,
		PlusSquare,
		Sparkles,
		Box,
		Shirt,
		PanelLeftClose,
		PanelLeftOpen,
		Plus,
		X,
		LogIn,
		LogOut,
		ShieldCheck
	} from '@lucide/svelte';
	import { appStore } from '$lib/stores/app.svelte';
	import { getCopy } from '$lib/i18n/translations';

	let copy = $derived(getCopy(appStore.locale));
	let createModalOpen = $state(false);
	let storeName = $state('');
	let storeNameAr = $state('');
	let storeCity = $state('');
	let storeCityAr = $state('');
	let creatingStore = $state(false);

	const navItems = $derived([
		{ href: '/', label: copy.nav.home, icon: Store },
		{ href: '/dashboard', label: copy.nav.dashboard, icon: LayoutDashboard },
		{ href: '/products/new', label: copy.nav.addProduct, icon: PlusSquare },
		{ href: '/studio', label: copy.nav.studio, icon: Sparkles },
		{ href: '/viewer', label: copy.nav.viewer, icon: Box },
		{ href: '/try-on', label: copy.nav.tryOn, icon: Shirt }
	]);

	function isActive(href: string): boolean {
		const path = page.url.pathname;
		if (href === '/') return path === '/';
		return path.startsWith(href);
	}

	async function handleCreateStore(e: SubmitEvent) {
		e.preventDefault();
		if (!storeName.trim() || creatingStore) return;
		creatingStore = true;
		try {
			await appStore.createTenantStore({
				name: storeName,
				nameAr: storeNameAr || storeName,
				city: storeCity || 'Global',
				cityAr: storeCityAr || 'عالمي'
			});
			storeName = '';
			storeNameAr = '';
			storeCity = '';
			storeCityAr = '';
			createModalOpen = false;
		} catch {
			// Error toast already surfaced by appStore
		} finally {
			creatingStore = false;
		}
	}
</script>

<!-- Mobile Backdrop -->
{#if appStore.mobileDrawerOpen}
	<button
		type="button"
		aria-label="Close navigation menu"
		onclick={() => (appStore.mobileDrawerOpen = false)}
		class="fixed inset-0 z-40 bg-black/70 lg:hidden"
	></button>
{/if}

<aside
	class="fixed inset-y-0 start-0 z-40 flex flex-col border-e border-white/10 bg-[#090b14] transition-transform duration-200 lg:sticky lg:top-0 lg:h-screen lg:translate-x-0 {appStore.mobileDrawerOpen
		? 'translate-x-0'
		: appStore.locale === 'ar'
			? 'translate-x-full lg:translate-x-0'
			: '-translate-x-full lg:translate-x-0'} {appStore.sidebarCollapsed ? 'lg:w-[76px]' : 'w-64'}"
>
	<div class="flex h-16 items-center justify-between border-b border-white/10 px-4">
		{#if !appStore.sidebarCollapsed}
			<a
				href="/"
				onclick={() => (appStore.mobileDrawerOpen = false)}
				class="font-display text-sm font-semibold tracking-wider text-white whitespace-nowrap shrink-0"
			>
				FASHIONVERSE 3D
			</a>
		{/if}
		<button
			type="button"
			onclick={() => (appStore.sidebarCollapsed = !appStore.sidebarCollapsed)}
			class="hidden h-9 w-9 items-center justify-center rounded-lg text-[#9b9ab0] transition-colors hover:bg-white/5 hover:text-white lg:flex"
			aria-label="Toggle sidebar"
		>
			{#if appStore.sidebarCollapsed}
				<PanelLeftOpen class="h-4 w-4" />
			{:else}
				<PanelLeftClose class="h-4 w-4" />
			{/if}
		</button>
		<button
			type="button"
			onclick={() => (appStore.mobileDrawerOpen = false)}
			class="flex h-9 w-9 items-center justify-center rounded-lg text-[#9b9ab0] hover:bg-white/5 hover:text-white lg:hidden"
			aria-label="Close sidebar"
		>
			<X class="h-4 w-4" />
		</button>
	</div>

	<!-- Tenant Switcher & Merchant Auth Session -->
	{#if !appStore.sidebarCollapsed}
		<div class="border-b border-white/10 p-4 space-y-3">
			<div>
				<div class="flex items-center justify-between">
					<span class="text-xs font-medium text-[#9b9ab0]">{copy.common.tenantLabel}</span>
					{#if appStore.session?.authenticated}
						<button
							type="button"
							onclick={() => (createModalOpen = true)}
							class="inline-flex items-center gap-1 text-xs font-medium text-violet-400 hover:text-violet-300 whitespace-nowrap"
						>
							<Plus class="h-3.5 w-3.5" />
							{copy.common.createStore}
						</button>
					{/if}
				</div>
				<select
					aria-label={copy.common.switchStore}
					value={appStore.activeTenantId}
					onchange={(e) => appStore.switchTenant((e.currentTarget as HTMLSelectElement).value)}
					class="mt-2 w-full rounded-lg border border-white/10 bg-[#111424] px-3 py-2 text-sm text-white outline-none focus:border-violet-500"
				>
					{#each appStore.tenants as tenant (tenant.id)}
						<option value={tenant.id}>
							{appStore.locale === 'ar' ? tenant.nameAr : tenant.name}
						</option>
					{/each}
				</select>
				<p class="mt-1.5 text-xs text-[#807f99]">
					{appStore.locale === 'ar' ? appStore.activeTenant.cityAr : appStore.activeTenant.city} · {appStore.activeTenant.plan}
				</p>
			</div>

			{#if appStore.session?.authenticated}
				<div class="flex items-center justify-between gap-2 rounded-lg border border-emerald-500/25 bg-emerald-500/10 px-2.5 py-2 text-[11px]">
					<div class="min-w-0">
						<p class="flex items-center gap-1 font-medium text-emerald-300 truncate">
							<ShieldCheck class="h-3.5 w-3.5 shrink-0" />
							<span class="truncate">{appStore.session.displayName}</span>
						</p>
						<p class="truncate text-[#9b9ab0]">{appStore.session.email}</p>
					</div>
					<button
						type="button"
						onclick={() => appStore.logout()}
						class="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-[#b4b3c7] hover:bg-white/10 hover:text-white"
						title={appStore.locale === 'ar' ? 'تسجيل الخروج' : 'Sign Out'}
					>
						<LogOut class="h-3.5 w-3.5" />
					</button>
				</div>
			{:else}
				<div class="space-y-1.5 rounded-lg border border-white/10 bg-[#111424] p-2.5">
					<p class="text-[11px] font-medium text-[#b4b3c7]">
						{appStore.locale === 'ar' ? 'حساب التاجر (مصادقة الخادم)' : 'Merchant Sign-In (Server Auth)'}
					</p>
					<div class="grid grid-cols-1 gap-1">
						<button
							type="button"
							onclick={() => appStore.loginDemoAccount('noir_owner')}
							class="inline-flex items-center gap-1.5 rounded-md bg-violet-600/20 px-2.5 py-1.5 text-[11px] font-medium text-violet-200 hover:bg-violet-600/30 text-start"
						>
							<LogIn class="h-3 w-3 shrink-0" />
							<span>Noir Atelier Owner</span>
						</button>
						<button
							type="button"
							onclick={() => appStore.loginDemoAccount('qaf_owner')}
							class="inline-flex items-center gap-1.5 rounded-md border border-white/10 px-2.5 py-1.5 text-[11px] text-[#d8d7e8] hover:bg-white/5 text-start"
						>
							<LogIn class="h-3 w-3 shrink-0" />
							<span>Qaf Studio Owner</span>
						</button>
						<button
							type="button"
							onclick={() => appStore.loginDemoAccount('multi_demo')}
							class="inline-flex items-center gap-1.5 rounded-md border border-white/10 px-2.5 py-1.5 text-[11px] text-[#d8d7e8] hover:bg-white/5 text-start"
						>
							<LogIn class="h-3 w-3 shrink-0" />
							<span>Multi-Store Operator</span>
						</button>
					</div>
				</div>
			{/if}
		</div>
	{/if}

	<nav class="flex-1 space-y-1 overflow-y-auto p-3" aria-label="Workspace Navigation">
		{#each navItems as item (item.href)}
			{@const Icon = item.icon}
			{@const active = isActive(item.href)}
			<a
				href={item.href}
				onclick={() => (appStore.mobileDrawerOpen = false)}
				title={appStore.sidebarCollapsed ? item.label : undefined}
				class="flex min-h-11 items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors whitespace-nowrap {active
					? 'bg-violet-600/20 text-violet-300 border border-violet-500/30'
					: 'text-[#b4b3c7] border border-transparent hover:bg-white/5 hover:text-white'}"
			>
				<Icon class="h-4 w-4 shrink-0" />
				{#if !appStore.sidebarCollapsed}
					<span class="truncate">{item.label}</span>
				{/if}
			</a>
		{/each}
	</nav>

	{#if !appStore.sidebarCollapsed}
		<div class="border-t border-white/10 p-4 text-xs text-[#807f99]">
			<p class="font-medium text-[#b4b3c7]">{copy.slogan}</p>
			<p class="mt-1">{copy.common.demoBadge}</p>
		</div>
	{/if}
</aside>

{#if createModalOpen}
	<div
		class="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
		role="dialog"
		aria-modal="true"
		aria-labelledby="create-store-title"
	>
		<form
			onsubmit={handleCreateStore}
			class="w-full max-w-md rounded-2xl border border-white/10 bg-[#0d0f1a] p-6 shadow-2xl"
		>
			<div class="flex items-center justify-between">
				<h2 id="create-store-title" class="text-lg font-semibold text-white">
					{copy.common.createStore}
				</h2>
				<button
					type="button"
					onclick={() => (createModalOpen = false)}
					class="rounded-lg p-1.5 text-[#9b9ab0] hover:bg-white/10 hover:text-white"
					aria-label="Close modal"
				>
					<X class="h-4 w-4" />
				</button>
			</div>

			<div class="mt-4 space-y-4">
				<div>
					<label for="store-name-en" class="block text-xs font-medium text-[#b4b3c7]">
						{appStore.locale === 'ar' ? 'اسم المتجر (بالإنجليزية)' : 'Brand Name (English)'}
					</label>
					<input
						id="store-name-en"
						type="text"
						required
						bind:value={storeName}
						placeholder="e.g. Maison Lumiere"
						class="mt-1.5 w-full rounded-lg border border-white/10 bg-[#141728] px-3 py-2.5 text-sm text-white outline-none focus:border-violet-500"
					/>
				</div>
				<div>
					<label for="store-name-ar" class="block text-xs font-medium text-[#b4b3c7]">
						{appStore.locale === 'ar' ? 'اسم المتجر (بالعربية)' : 'Brand Name (Arabic)'}
					</label>
					<input
						id="store-name-ar"
						type="text"
						bind:value={storeNameAr}
						placeholder="مثال: دار لوميير"
						class="mt-1.5 w-full rounded-lg border border-white/10 bg-[#141728] px-3 py-2.5 text-sm text-white outline-none focus:border-violet-500"
					/>
				</div>
				<div class="grid grid-cols-2 gap-3">
					<div>
						<label for="store-city-en" class="block text-xs font-medium text-[#b4b3c7]">
							{appStore.locale === 'ar' ? 'المدينة' : 'City'}
						</label>
						<input
							id="store-city-en"
							type="text"
							bind:value={storeCity}
							placeholder="Dubai / Paris"
							class="mt-1.5 w-full rounded-lg border border-white/10 bg-[#141728] px-3 py-2.5 text-sm text-white outline-none focus:border-violet-500"
						/>
					</div>
					<div>
						<label for="store-city-ar" class="block text-xs font-medium text-[#b4b3c7]">
							{appStore.locale === 'ar' ? 'المدينة (عربي)' : 'City (Arabic)'}
						</label>
						<input
							id="store-city-ar"
							type="text"
							bind:value={storeCityAr}
							placeholder="دبي"
							class="mt-1.5 w-full rounded-lg border border-white/10 bg-[#141728] px-3 py-2.5 text-sm text-white outline-none focus:border-violet-500"
						/>
					</div>
				</div>
			</div>

			<div class="mt-6 flex items-center justify-end gap-3">
				<button
					type="button"
					onclick={() => (createModalOpen = false)}
					class="min-h-10 rounded-lg border border-white/10 px-4 py-2 text-sm text-[#d8d7e8] hover:bg-white/5"
				>
					{copy.common.cancel}
				</button>
				<button
					type="submit"
					class="min-h-10 rounded-lg bg-violet-600 px-4 py-2 text-sm font-medium text-white hover:bg-violet-500"
				>
					{copy.common.createStore}
				</button>
			</div>
		</form>
	</div>
{/if}
