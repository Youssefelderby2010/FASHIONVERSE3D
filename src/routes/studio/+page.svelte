<script lang="ts">
	import { goto } from '$app/navigation';
	import {
		CheckCircle2,
		AlertTriangle,
		Sparkles,
		Box,
		Shirt,
		ArrowRight,
		ArrowLeft
	} from '@lucide/svelte';
	import type { ExperienceType, Model3DAsset, ProductImage } from '$lib/types/fashion';
	import { appStore } from '$lib/stores/app.svelte';
	import { getCopy } from '$lib/i18n/translations';
	import { analyzeStudioReadiness } from '$lib/services/studioReadiness';
	import ImageDropzone from '$lib/components/products/ImageDropzone.svelte';

	let copy = $derived(getCopy(appStore.locale));

	let activeStep = $state(0);
	let selectedProductId = $state<string>('new');
	let studioName = $state('');
	let studioPrice = $state('420');
	let studioImages = $state<ProductImage[]>([]);
	let studioModel3D = $state<Model3DAsset | null>(null);
	let experienceType = $state<ExperienceType>('3d_viewer');

	let checkingServer = $state(false);
	let publishing = $state(false);
	let serverStatus = $state<{
		tryOnApiConnected: boolean;
		d1Connected: boolean;
		d1SchemaReady?: boolean;
		r2Connected: boolean;
	} | null>(null);

	let readiness = $derived(analyzeStudioReadiness(studioImages, studioModel3D, experienceType));

	function handleSelectSource(id: string) {
		selectedProductId = id;
		if (id === 'new') {
			studioName = '';
			studioPrice = '420';
			studioImages = [];
			studioModel3D = null;
			experienceType = '3d_viewer';
			return;
		}
		const found = appStore.getProductById(id);
		if (found) {
			studioName = appStore.locale === 'ar' ? found.nameAr || found.name : found.name;
			studioPrice = String(found.discountPrice ?? found.price);
			studioImages = [...found.images];
			studioModel3D = found.model3D;
			experienceType = found.experienceType;
		}
	}

	async function checkServerPipeline() {
		checkingServer = true;
		try {
			const res = await fetch('/api/health');
			const data = (await res.json()) as {
				tryOnApiConnected: boolean;
				d1Connected: boolean;
				d1SchemaReady?: boolean;
				r2Connected: boolean;
			};
			serverStatus = data;
		} catch {
			serverStatus = {
				tryOnApiConnected: false,
				d1Connected: false,
				d1SchemaReady: false,
				r2Connected: false
			};
		} finally {
			checkingServer = false;
		}
	}

	async function handlePublishToStore() {
		if (!appStore.session?.authenticated) {
			appStore.pushToast({
				type: 'warning',
				title:
					appStore.locale === 'ar'
						? 'سجّل الدخول بحساب التاجر أولاً لنشر المنتج.'
						: 'Sign in with a merchant account before publishing.'
			});
			return;
		}
		if (studioImages.length === 0) {
			appStore.pushToast({
				type: 'warning',
				title:
					appStore.locale === 'ar'
						? 'ارفع صورة واحدة على الأقل قبل الحفظ.'
						: 'Upload at least one garment image before publishing.'
			});
			activeStep = 0;
			return;
		}

		publishing = true;
		try {
			if (selectedProductId !== 'new') {
				await appStore.updateProduct(selectedProductId, {
					images: studioImages,
					model3D: studioModel3D,
					experienceType,
					studioStatus: studioModel3D ? 'published' : 'ready_for_api'
				});
				appStore.pushToast({
					type: 'success',
					title:
						appStore.locale === 'ar'
							? 'تم تجهيز المنتج وحفظه في المتجر'
							: 'Product staged and updated in store'
				});
				goto('/dashboard');
				return;
			}

			const title = studioName.trim() || 'Studio Staged Garment';
			await appStore.addProduct({
				sku: `STU-${Math.floor(100 + Math.random() * 899)}`,
				name: title,
				nameAr: title,
				description: 'Prepared via AI Fashion Studio workflow.',
				descriptionAr: 'تم إعداده عبر استوديو الأزياء.',
				price: Number(studioPrice) > 0 ? Number(studioPrice) : 420,
				discountPrice: null,
				category: 'women',
				sizes: ['S', 'M', 'L'],
				colors: [{ id: 'c_std', name: 'Obsidian', nameAr: 'أوابسيديان', hex: '#141728' }],
				stock: 10,
				images: studioImages,
				model3D: studioModel3D,
				experienceType,
				studioStatus: studioModel3D ? 'published' : 'ready_for_api',
				isDemoData: false
			});

			appStore.pushToast({
				type: 'success',
				title:
					appStore.locale === 'ar'
						? 'تمت إضافة المنتج المجهز إلى الكتالوج'
						: 'Staged garment added to catalog'
			});
			goto('/dashboard');
		} catch (err) {
			appStore.pushToast({
				type: 'error',
				title: appStore.locale === 'ar' ? 'فشل نشر المنتج' : 'Publish Failed',
				description: err instanceof Error ? err.message : undefined
			});
		} finally {
			publishing = false;
		}
	}
</script>

<div class="space-y-8">
	<div class="border-b border-white/10 pb-6">
		<h1 class="font-display text-2xl font-semibold text-white sm:text-3xl">{copy.studio.title}</h1>
		<p class="mt-1 text-sm text-[#9b9ab0]">{copy.studio.subtitle}</p>
	</div>

	<!-- Honest Offline AI Pipeline Notice -->
	<div class="flex items-start gap-3 rounded-xl border border-amber-500/30 bg-amber-500/10 p-4">
		<AlertTriangle class="mt-0.5 h-5 w-5 shrink-0 text-amber-300" />
		<div>
			<h2 class="text-sm font-semibold text-amber-200">{copy.studio.offlineNoticeTitle}</h2>
			<p class="mt-1 text-xs leading-relaxed text-amber-100/80">{copy.studio.offlineNoticeBody}</p>
		</div>
	</div>

	<!-- 6-Step Stepper -->
	<div class="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
		{#each copy.studio.steps as label, idx (label)}
			<button
				type="button"
				onclick={() => {
					activeStep = idx;
					if (idx === 4 && !serverStatus) checkServerPipeline();
				}}
				class="min-h-11 rounded-xl border px-3 py-2 text-start text-xs font-medium transition-colors {activeStep ===
				idx
					? 'border-violet-500 bg-violet-600/20 text-white'
					: 'border-white/10 bg-[#0d0f1a] text-[#9b9ab0] hover:text-white'}"
			>
				{label}
			</button>
		{/each}
	</div>

	<!-- Workspace Panel -->
	<div class="rounded-2xl border border-white/10 bg-[#0d0f1a] p-5 sm:p-6">
		{#if activeStep === 0}
			<div class="space-y-6">
				<div class="grid grid-cols-1 gap-4 md:grid-cols-3">
					<div>
						<label for="studio-source" class="block text-xs font-medium text-[#b4b3c7]">
							{copy.studio.selectProduct}
						</label>
						<select
							id="studio-source"
							value={selectedProductId}
							onchange={(e) => handleSelectSource((e.currentTarget as HTMLSelectElement).value)}
							class="mt-1.5 w-full rounded-lg border border-white/10 bg-[#141728] px-3 py-2.5 text-sm text-white outline-none focus:border-violet-500"
						>
							<option value="new">{copy.studio.customDraftOption}</option>
							{#each appStore.products as prod (prod.id)}
								<option value={prod.id}>
									{appStore.locale === 'ar' ? prod.nameAr || prod.name : prod.name}
								</option>
							{/each}
						</select>
					</div>

					<div>
						<label for="studio-title" class="block text-xs font-medium text-[#b4b3c7]">
							{copy.productForm.nameEn}
						</label>
						<input
							id="studio-title"
							type="text"
							bind:value={studioName}
							placeholder="Atelier Garment Name"
							class="mt-1.5 w-full rounded-lg border border-white/10 bg-[#141728] px-3 py-2.5 text-sm text-white outline-none focus:border-violet-500"
						/>
					</div>

					<div>
						<label for="studio-price" class="block text-xs font-medium text-[#b4b3c7]">
							{copy.productForm.price}
						</label>
						<input
							id="studio-price"
							type="number"
							min="1"
							bind:value={studioPrice}
							class="mt-1.5 w-full rounded-lg border border-white/10 bg-[#141728] px-3 py-2.5 text-sm tabular-nums text-white outline-none focus:border-violet-500"
						/>
					</div>
				</div>

				<ImageDropzone images={studioImages} onChange={(next) => (studioImages = next)} />
			</div>
		{:else if activeStep === 1}
			<div class="space-y-5">
				<div class="flex flex-wrap items-center justify-between gap-4">
					<h2 class="text-base font-semibold text-white">{copy.studio.readinessTitle}</h2>
					<span class="font-mono text-sm font-semibold tabular-nums text-violet-300">
						{readiness.scorePercent}%
					</span>
				</div>

				<div class="divide-y divide-white/10 rounded-xl border border-white/10 bg-[#080a14]">
					{#each readiness.checks as check (check.id)}
						<div class="flex items-start gap-3 p-4">
							{#if check.passed}
								<CheckCircle2 class="mt-0.5 h-5 w-5 shrink-0 text-emerald-400" />
							{:else}
								<AlertTriangle class="mt-0.5 h-5 w-5 shrink-0 text-amber-400" />
							{/if}
							<div>
								<p class="text-sm font-medium text-white">
									{appStore.locale === 'ar' ? check.labelAr : check.labelEn}
								</p>
								<p class="mt-0.5 text-xs text-[#9b9ab0]">
									{appStore.locale === 'ar' ? check.detailAr : check.detailEn}
								</p>
							</div>
						</div>
					{/each}
				</div>
			</div>
		{:else if activeStep === 2}
			<div class="space-y-4">
				<h2 class="text-base font-semibold text-white">{copy.studio.experienceChoiceTitle}</h2>
				<div class="grid grid-cols-1 gap-4 md:grid-cols-2">
					<button
						type="button"
						onclick={() => (experienceType = 'virtual_try_on')}
						class="flex flex-col items-start rounded-xl border p-5 text-start transition-colors {experienceType ===
						'virtual_try_on'
							? 'border-violet-500 bg-violet-600/15'
							: 'border-white/10 bg-[#080a14] hover:border-white/25'}"
					>
						<Shirt class="h-6 w-6 text-violet-400" />
						<h3 class="mt-3 text-base font-semibold text-white">{copy.studio.expTryOn}</h3>
						<p class="mt-1 text-xs leading-relaxed text-[#9b9ab0]">
							{copy.studio.expTryOnDesc}
						</p>
					</button>

					<button
						type="button"
						onclick={() => (experienceType = '3d_viewer')}
						class="flex flex-col items-start rounded-xl border p-5 text-start transition-colors {experienceType ===
						'3d_viewer'
							? 'border-violet-500 bg-violet-600/15'
							: 'border-white/10 bg-[#080a14] hover:border-white/25'}"
					>
						<Box class="h-6 w-6 text-violet-400" />
						<h3 class="mt-3 text-base font-semibold text-white">{copy.studio.exp3D}</h3>
						<p class="mt-1 text-xs leading-relaxed text-[#9b9ab0]">{copy.studio.exp3DDesc}</p>
					</button>
				</div>
			</div>
		{:else if activeStep === 3}
			<div class="space-y-4">
				<h2 class="text-base font-semibold text-white">{copy.studio.steps[3]}</h2>
				<dl class="grid grid-cols-1 gap-4 rounded-xl border border-white/10 bg-[#080a14] p-5 sm:grid-cols-2">
					<div>
						<dt class="text-xs text-[#9b9ab0]">{copy.productForm.nameEn}</dt>
						<dd class="mt-1 text-sm font-medium text-white">
							{studioName || 'Studio Staged Garment'}
						</dd>
					</div>
					<div>
						<dt class="text-xs text-[#9b9ab0]">{copy.productForm.price}</dt>
						<dd class="mt-1 text-sm font-medium tabular-nums text-white">${studioPrice}</dd>
					</div>
					<div>
						<dt class="text-xs text-[#9b9ab0]">{copy.productForm.experienceType}</dt>
						<dd class="mt-1 text-sm font-medium text-violet-300">{experienceType}</dd>
					</div>
					<div>
						<dt class="text-xs text-[#9b9ab0]">{copy.productForm.imagesSection}</dt>
						<dd class="mt-1 text-sm font-medium tabular-nums text-white">
							{studioImages.length} {appStore.locale === 'ar' ? 'صور' : 'images'}
						</dd>
					</div>
				</dl>
			</div>
		{:else if activeStep === 4}
			<div class="space-y-4">
				<div class="flex flex-wrap items-center justify-between gap-3">
					<h2 class="text-base font-semibold text-white">{copy.studio.steps[4]}</h2>
					<button
						type="button"
						disabled={checkingServer}
						onclick={checkServerPipeline}
						class="inline-flex min-h-9 items-center gap-2 rounded-lg border border-white/15 bg-[#141728] px-3.5 py-1.5 text-xs font-medium text-white hover:border-violet-500"
					>
						<Sparkles class="h-3.5 w-3.5 text-violet-400" />
						{checkingServer ? '...' : copy.studio.prepareBtn}
					</button>
				</div>

				<div class="rounded-xl border border-white/10 bg-[#080a14] p-5 space-y-3 text-xs">
					<div class="flex items-center justify-between">
						<span class="text-[#b4b3c7]">External AI Virtual Try-On / 3D Reconstruction API</span>
						<span class={serverStatus?.tryOnApiConnected ? 'text-emerald-400' : 'text-amber-300'}>
							{serverStatus?.tryOnApiConnected
								? 'Connected'
								: appStore.locale === 'ar'
									? 'غير متصل (Disconnected)'
									: 'Disconnected'}
						</span>
					</div>
					<div class="flex items-center justify-between">
						<span class="text-[#b4b3c7]">Cloudflare D1 Database Binding</span>
						<span class={serverStatus?.d1Connected ? 'text-emerald-400' : 'text-[#9b9ab0]'}>
							{#if serverStatus?.d1Connected && serverStatus?.d1SchemaReady}
								Bound & Migrated
							{:else if serverStatus?.d1Connected}
								Bound (Migration Pending)
							{:else}
								IndexedDB Local Mode (Schema Ready)
							{/if}
						</span>
					</div>
					<div class="flex items-center justify-between">
						<span class="text-[#b4b3c7]">Cloudflare R2 Media Bucket</span>
						<span class={serverStatus?.r2Connected ? 'text-emerald-400' : 'text-[#9b9ab0]'}>
							{serverStatus?.r2Connected ? 'Bound' : 'IndexedDB Local Fallback (R2 Ready)'}
						</span>
					</div>
				</div>
			</div>
		{:else}
			<div class="space-y-5">
				<h2 class="text-base font-semibold text-white">{copy.studio.steps[5]}</h2>
				<p class="text-sm text-[#9b9ab0]">
					{appStore.locale === 'ar'
						? 'تأكد من الصور والبيانات الجاهزة. يمكنك حفظ المنتج في كتالوج المتجر الآن، وإذا كان لديك ملف GLB يمكنك معاينته في العارض ثلاثي الأبعاد.'
						: 'Review your staged images and readiness state. Save the product to your active store catalog or inspect any attached GLB asset in the 3D Viewer.'}
				</p>

				{#if studioModel3D}
					{#await import('$lib/components/viewer3d/FashionModelViewer.svelte') then mod}
						{@const Viewer = mod.default}
						<Viewer compact={true} modelUrl={studioModel3D.url} modelName={studioModel3D.fileName} />
					{/await}
				{/if}

				<div class="flex justify-end">
					<button
						type="button"
						disabled={publishing}
						onclick={handlePublishToStore}
						class="min-h-11 rounded-lg bg-violet-600 px-6 py-2.5 text-sm font-semibold text-white hover:bg-violet-500 disabled:opacity-50"
					>
						{publishing ? '...' : copy.studio.publishBtn}
					</button>
				</div>
			</div>
		{/if}

		<!-- Step Footer Controls -->
		<div class="mt-8 flex items-center justify-between border-t border-white/10 pt-5">
			<button
				type="button"
				disabled={activeStep === 0}
				onclick={() => (activeStep = Math.max(0, activeStep - 1))}
				class="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-white/10 px-4 py-2 text-xs font-medium text-[#d8d7e8] hover:bg-white/5 disabled:opacity-40"
			>
				<ArrowLeft class="h-3.5 w-3.5" />
				{appStore.locale === 'ar' ? 'السابق' : 'Previous'}
			</button>

			{#if activeStep < 5}
				<button
					type="button"
					onclick={() => {
						const next = Math.min(5, activeStep + 1);
						activeStep = next;
						if (next === 4 && !serverStatus) checkServerPipeline();
					}}
					class="inline-flex min-h-10 items-center gap-1.5 rounded-lg bg-violet-600 px-4 py-2 text-xs font-semibold text-white hover:bg-violet-500"
				>
					{appStore.locale === 'ar' ? 'التالي' : 'Next'}
					<ArrowRight class="h-3.5 w-3.5" />
				</button>
			{/if}
		</div>
	</div>
</div>
