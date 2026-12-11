<script lang="ts">
	import { Plus, Edit3, Trash2, Box, Eye, Info } from '@lucide/svelte';
	import { appStore } from '$lib/stores/app.svelte';
	import { getCopy } from '$lib/i18n/translations';
	import MetricCard from '$lib/components/dashboard/MetricCard.svelte';

	let copy = $derived(getCopy(appStore.locale));

	let totalViews = $derived(appStore.products.reduce((sum, p) => sum + p.viewsCount, 0));
	let totalTryOns = $derived(appStore.products.reduce((sum, p) => sum + p.tryOnCount, 0));
	let totalSales = $derived(appStore.orders.reduce((sum, o) => sum + o.amount, 0));
	let mostViewed = $derived(
		[...appStore.products].sort((a, b) => b.viewsCount - a.viewsCount).slice(0, 3)
	);

	function requestDeleteProduct(productId: string, productName: string) {
		appStore.openConfirm({
			title: copy.dashboard.confirmDeleteTitle,
			message: `${copy.dashboard.confirmDeleteMessage} (${productName})`,
			confirmLabel: copy.common.delete,
			cancelLabel: copy.common.cancel,
			destructive: true,
			onConfirm: async () => {
				try {
					await appStore.deleteProduct(productId);
					appStore.pushToast({
						type: 'success',
						title: appStore.locale === 'ar' ? 'تم حذف المنتج' : 'Product deleted',
						description: productName
					});
				} catch (err) {
					appStore.pushToast({
						type: 'error',
						title: appStore.locale === 'ar' ? 'فشل حذف المنتج' : 'Delete failed',
						description: err instanceof Error ? err.message : undefined
					});
				}
			}
		});
	}
</script>

<div class="space-y-8">
	<div class="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-6">
		<div>
			<h1 class="font-display text-2xl font-semibold text-white sm:text-3xl">
				{copy.dashboard.title}
			</h1>
			<p class="mt-1 text-sm text-[#9b9ab0]">
				{appStore.locale === 'ar' ? appStore.activeTenant.nameAr : appStore.activeTenant.name} · {copy.dashboard.subtitle}
			</p>
		</div>

		<a
			href="/products/new"
			class="inline-flex min-h-11 items-center gap-2 rounded-lg bg-violet-600 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-violet-500 whitespace-nowrap"
		>
			<Plus class="h-4 w-4" />
			{copy.dashboard.addProductBtn}
		</a>
	</div>

	{#if !appStore.session?.authenticated}
		<div class="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-xs text-amber-100">
			<span>
				{appStore.locale === 'ar'
					? 'سجّل الدخول بحساب التاجر لتفعيل حفظ وتعديل وحذف المنتجات عبر الخادم.'
					: 'Sign in with a verified merchant account to create, edit, or delete catalog products.'}
			</span>
			<div class="flex flex-wrap gap-2">
				<button
					type="button"
					onclick={() => appStore.loginDemoAccount('noir_owner')}
					class="rounded-lg bg-amber-500/20 px-3 py-1.5 font-semibold text-amber-100 hover:bg-amber-500/30"
				>
					Noir Atelier
				</button>
				<button
					type="button"
					onclick={() => appStore.loginDemoAccount('multi_demo')}
					class="rounded-lg border border-amber-400/30 px-3 py-1.5 font-semibold text-amber-100 hover:bg-amber-500/20"
				>
					Multi-Store Demo
				</button>
			</div>
		</div>
	{/if}

	<!-- Clear Demo Data Transparency Banner -->
	<div class="flex items-start gap-3 rounded-xl border border-violet-500/25 bg-violet-600/10 p-4 text-xs text-[#d8d7e8]">
		<Info class="mt-0.5 h-4 w-4 shrink-0 text-violet-400" />
		<span>{copy.dashboard.demoNotice}</span>
	</div>

	<!-- KPI Row -->
	<div class="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
		<MetricCard
			label={copy.dashboard.kpis.products}
			value={appStore.products.length}
			hint={`${appStore.products.filter((p) => p.model3D).length} GLB 3D`}
		/>
		<MetricCard
			label={copy.dashboard.kpis.orders}
			value={appStore.orders.length}
			hint={copy.common.demoBadge}
		/>
		<MetricCard
			label={copy.dashboard.kpis.sales}
			value={`$${totalSales.toLocaleString()}`}
			hint={copy.common.demoBadge}
		/>
		<MetricCard
			label={copy.dashboard.kpis.tryOns}
			value={totalTryOns.toLocaleString()}
			hint={`${totalViews.toLocaleString()} ${appStore.locale === 'ar' ? 'مشاهدة' : 'views'}`}
		/>
	</div>

	<!-- Most Viewed + Recent Orders -->
	<div class="grid grid-cols-1 gap-6 lg:grid-cols-12">
		<section class="rounded-2xl border border-white/10 bg-[#0d0f1a] p-5 sm:p-6 lg:col-span-7">
			<h2 class="text-base font-semibold text-white">{copy.dashboard.mostViewed}</h2>
			{#if mostViewed.length > 0}
				<div class="mt-4 divide-y divide-white/10">
					{#each mostViewed as prod (prod.id)}
						{@const img = prod.images.find((i) => i.isPrimary) ?? prod.images[0]}
						<div class="flex items-center justify-between gap-4 py-3.5 first:pt-0 last:pb-0">
							<div class="flex items-center gap-3 min-w-0">
								{#if img}
									<img
										src={img.url}
										alt={prod.name}
										referrerPolicy="no-referrer"
										class="h-12 w-14 shrink-0 rounded-lg object-cover bg-[#141728]"
									/>
								{/if}
								<div class="min-w-0">
									<p class="truncate text-sm font-medium text-white">
										{appStore.locale === 'ar' ? prod.nameAr || prod.name : prod.name}
									</p>
									<p class="text-xs text-[#9b9ab0]">
										{copy.home.categories[prod.category]} · {prod.tryOnCount} Try-Ons
									</p>
								</div>
							</div>
							<div class="flex items-center gap-1.5 text-xs tabular-nums text-[#d8d7e8] shrink-0">
								<Eye class="h-3.5 w-3.5 text-violet-400" />
								<span>{prod.viewsCount.toLocaleString()}</span>
							</div>
						</div>
					{/each}
				</div>
			{:else}
				<p class="mt-4 text-xs text-[#9b9ab0]">{copy.dashboard.emptyProducts}</p>
			{/if}
		</section>

		<section class="rounded-2xl border border-white/10 bg-[#0d0f1a] p-5 sm:p-6 lg:col-span-5">
			<h2 class="text-base font-semibold text-white">{copy.dashboard.kpis.orders}</h2>
			<div class="mt-4 divide-y divide-white/10">
				{#each appStore.orders as ord (ord.id)}
					<div class="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
						<div class="min-w-0">
							<p class="truncate text-sm font-medium text-white">{ord.customerName}</p>
							<p class="truncate text-xs text-[#9b9ab0]">
								{ord.id} · {appStore.locale === 'ar' ? ord.productNameAr : ord.productName}
							</p>
						</div>
						<div class="text-end shrink-0 tabular-nums">
							<p class="text-sm font-semibold text-white">${ord.amount}</p>
							<p class="text-[11px] text-[#9b9ab0]">{ord.createdAt}</p>
						</div>
					</div>
				{/each}
			</div>
		</section>
	</div>

	<!-- Product & Media Catalog Management Table -->
	<section class="rounded-2xl border border-white/10 bg-[#0d0f1a] p-5 sm:p-6">
		<div class="flex flex-wrap items-center justify-between gap-3 pb-4">
			<h2 class="text-base font-semibold text-white">{copy.dashboard.manageProducts}</h2>
			<a
				href="/studio"
				class="text-xs font-medium text-violet-400 hover:text-violet-300 whitespace-nowrap"
			>
				{copy.nav.studio}
			</a>
		</div>

		{#if appStore.products.length > 0}
			<div class="overflow-x-auto">
				<table class="w-full min-w-[720px] border-collapse text-start text-sm">
					<thead>
						<tr class="border-y border-white/10 text-xs text-[#9b9ab0]">
							<th class="py-3 pe-4 font-medium text-start">{copy.dashboard.table.product}</th>
							<th class="py-3 px-3 font-medium text-start">{copy.dashboard.table.category}</th>
							<th class="py-3 px-3 font-medium text-end">{copy.dashboard.table.price}</th>
							<th class="py-3 px-3 font-medium text-end">{copy.dashboard.table.stock}</th>
							<th class="py-3 px-3 font-medium text-start">{copy.dashboard.table.media}</th>
							<th class="py-3 ps-3 font-medium text-end">{copy.dashboard.table.actions}</th>
						</tr>
					</thead>
					<tbody class="divide-y divide-white/10">
						{#each appStore.products as prod (prod.id)}
							{@const thumb = prod.images.find((i) => i.isPrimary) ?? prod.images[0]}
							{@const prodTitle = appStore.locale === 'ar' ? prod.nameAr || prod.name : prod.name}
							<tr class="hover:bg-white/[0.02]">
								<td class="py-3.5 pe-4">
									<div class="flex items-center gap-3">
										{#if thumb}
											<img
												src={thumb.url}
												alt={prodTitle}
												referrerPolicy="no-referrer"
												class="h-11 w-14 shrink-0 rounded-lg object-cover bg-[#141728]"
											/>
										{/if}
										<div class="min-w-0">
											<p class="truncate font-medium text-white max-w-[240px]">{prodTitle}</p>
											<p class="text-xs font-mono text-[#807f99]">{prod.sku}</p>
										</div>
									</div>
								</td>
								<td class="py-3.5 px-3 text-xs text-[#b4b3c7]">
									{copy.home.categories[prod.category]}
								</td>
								<td class="py-3.5 px-3 text-end tabular-nums font-medium text-white">
									${prod.discountPrice ?? prod.price}
								</td>
								<td class="py-3.5 px-3 text-end tabular-nums text-[#b4b3c7]">
									{prod.stock}
								</td>
								<td class="py-3.5 px-3 text-xs text-[#b4b3c7]">
									<span>{prod.images.length} {appStore.locale === 'ar' ? 'صور' : 'img'}</span>
									<span aria-hidden="true"> · </span>
									<span class={prod.model3D ? 'text-violet-300' : 'text-[#807f99]'}>
										{prod.model3D ? 'GLB Ready' : 'No 3D'}
									</span>
								</td>
								<td class="py-3.5 ps-3">
									<div class="flex items-center justify-end gap-1.5">
										<a
											href="/viewer?product={prod.id}"
											class="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-white/10 text-[#d8d7e8] hover:border-violet-500/50 hover:text-white"
											title={copy.common.view3d}
										>
											<Box class="h-4 w-4 text-violet-400" />
										</a>
										<a
											href="/products/{prod.id}/edit"
											class="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-white/10 text-[#d8d7e8] hover:border-violet-500/50 hover:text-white"
											title={copy.common.edit}
										>
											<Edit3 class="h-4 w-4" />
										</a>
										<button
											type="button"
											onclick={() => requestDeleteProduct(prod.id, prodTitle)}
											class="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-white/10 text-rose-400 hover:border-rose-500/40 hover:bg-rose-500/10"
											title={copy.common.delete}
										>
											<Trash2 class="h-4 w-4" />
										</button>
									</div>
								</td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
		{:else}
			<div class="py-10 text-center">
				<p class="text-sm text-[#9b9ab0]">{copy.dashboard.emptyProducts}</p>
				<a
					href="/products/new"
					class="mt-4 inline-flex min-h-10 items-center rounded-lg bg-violet-600 px-4 py-2 text-xs font-semibold text-white hover:bg-violet-500"
				>
					{copy.dashboard.emptyProductsAction}
				</a>
			</div>
		{/if}
	</section>
</div>
