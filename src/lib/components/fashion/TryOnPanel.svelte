<script lang="ts">
	import { onDestroy, untrack } from 'svelte';
	import {
		Upload,
		Shirt,
		CheckCircle2,
		AlertTriangle,
		AlertCircle,
		Loader2,
		ShieldCheck
	} from '@lucide/svelte';
	import type { Product, TryOnJob } from '$lib/types/fashion';
	import { appStore } from '$lib/stores/app.svelte';
	import { getCopy } from '$lib/i18n/translations';
	import {
		loadImageBlobForUpload,
		validateAndPersistImageFile
	} from '$lib/services/storage';
	import { submitTryOnRequest } from '$lib/services/tryonClient';

	let { initialProductId = '' }: { initialProductId?: string } = $props();

	let copy = $derived(getCopy(appStore.locale));

	let selectedProductId = $state('');
	let customerPhotoFile = $state<File | Blob | null>(null);
	let customerPhotoUrl = $state<string>('');
	let customerPhotoName = $state<string>('');
	let customerPhotoBlobUrlOwned = false;
	let consentGranted = $state(false);
	let currentJob = $state<TryOnJob | null>(null);
	let submitting = $state(false);
	let photoInputEl = $state<HTMLInputElement | null>(null);

	function releaseOwnedPreviewUrl() {
		if (customerPhotoBlobUrlOwned && customerPhotoUrl.startsWith('blob:')) {
			URL.revokeObjectURL(customerPhotoUrl);
		}
		customerPhotoBlobUrlOwned = false;
	}

	onDestroy(() => {
		releaseOwnedPreviewUrl();
	});

	$effect(() => {
		const initId = initialProductId;
		const firstId = appStore.products[0]?.id ?? '';
		const current = untrack(() => selectedProductId);
		if (initId && current !== initId) {
			selectedProductId = initId;
		} else if (!current && firstId) {
			selectedProductId = firstId;
		}
	});

	let selectedProduct = $derived<Product | undefined>(
		appStore.products.find((p) => p.id === selectedProductId) ?? appStore.products[0]
	);

	let productPrimaryImage = $derived(
		selectedProduct?.images.find((i) => i.isPrimary) ?? selectedProduct?.images[0] ?? null
	);

	async function handlePhotoUpload(e: Event) {
		const input = e.currentTarget as HTMLInputElement;
		const file = input.files?.[0];
		if (!file) return;

		const res = await validateAndPersistImageFile(file, appStore.activeTenantId, 'front', true, {
			persistInStore: false
		});
		if (!res.ok) {
			appStore.pushToast({
				type: 'error',
				title: appStore.locale === 'ar' ? res.errorAr : res.errorEn
			});
			input.value = '';
			return;
		}

		releaseOwnedPreviewUrl();
		customerPhotoFile = res.file;
		customerPhotoUrl = res.image.url;
		customerPhotoName = res.image.fileName;
		customerPhotoBlobUrlOwned = res.image.url.startsWith('blob:');
		currentJob = null;
		input.value = '';
	}

	async function useStudioReferencePhoto() {
		try {
			const res = await fetch('/images/tryon_model_portrait_1796976518846.jpg');
			if (!res.ok) throw new Error('Unable to load reference image');
			const blob = await res.blob();
			releaseOwnedPreviewUrl();
			customerPhotoFile = blob;
			customerPhotoUrl = '/images/tryon_model_portrait_1796976518846.jpg';
			customerPhotoName = 'studio-reference-model.jpg';
			customerPhotoBlobUrlOwned = false;
			currentJob = null;
		} catch {
			appStore.pushToast({
				type: 'error',
				title:
					appStore.locale === 'ar'
						? 'تعذر تحميل صورة العارض المرجعية.'
						: 'Failed to load studio reference portrait.'
			});
		}
	}

	async function handleTryItOn() {
		if (!appStore.session?.authenticated) {
			appStore.pushToast({
				type: 'warning',
				title:
					appStore.locale === 'ar'
						? 'سجّل الدخول بحساب تاجر أولاً لإرسال طلب محمي للخادم.'
						: 'Sign in with a merchant account first to send an authenticated request.'
			});
			return;
		}

		if (!selectedProduct || !customerPhotoFile || !customerPhotoUrl) {
			appStore.pushToast({
				type: 'warning',
				title:
					appStore.locale === 'ar'
						? 'يرجى اختيار المنتج ورفع صورة مرجعية أولاً.'
						: 'Select a garment and upload a reference photo first.'
			});
			return;
		}
		if (!consentGranted) {
			appStore.pushToast({
				type: 'warning',
				title:
					appStore.locale === 'ar'
						? 'يلزم تأكيد الموافقة قبل إرسال الصورة للخادم.'
						: 'Explicit consent is required before submitting customer photos.'
			});
			return;
		}

		submitting = true;
		currentJob = {
			id: 'pending',
			tenantId: appStore.activeTenantId,
			productId: selectedProduct.id,
			customerPhotoUrl,
			consentGranted,
			status: 'processing',
			providerName: 'Server Proxy (/api/tryon)',
			messageEn: copy.tryOn.states.processing,
			messageAr: copy.tryOn.states.processing,
			createdAt: new Date().toISOString()
		};

		const garmentBlob = productPrimaryImage
			? await loadImageBlobForUpload(productPrimaryImage, appStore.activeTenantId)
			: null;

		const job = await submitTryOnRequest({
			tenantId: appStore.activeTenantId,
			productId: selectedProduct.id,
			productName: selectedProduct.name,
			customerPhotoFile,
			customerPhotoFileName: customerPhotoName || 'customer_photo.jpg',
			customerPhotoPreviewUrl: customerPhotoUrl,
			garmentImageBlob: garmentBlob,
			garmentImageFileName: productPrimaryImage?.fileName,
			garmentImageUrl: productPrimaryImage?.url,
			consentGranted
		});

		currentJob = job;
		appStore.recordTryOnJob(job);
		submitting = false;
	}
</script>

<div class="grid grid-cols-1 gap-6 lg:grid-cols-3">
	<!-- Step 1: Customer Photo Upload + Consent -->
	<div class="rounded-2xl border border-white/10 bg-[#0d0f1a] p-5">
		<h2 class="text-base font-semibold text-white">{copy.tryOn.uploadPhotoTitle}</h2>

		<div class="mt-4 overflow-hidden rounded-xl border border-white/10 bg-[#131626] aspect-[3/4]">
			{#if customerPhotoUrl}
				<img
					src={customerPhotoUrl}
					alt={customerPhotoName || 'Reference photo'}
					referrerPolicy="no-referrer"
					class="h-full w-full object-cover"
				/>
			{:else}
				<div class="flex h-full flex-col items-center justify-center p-6 text-center">
					<Upload class="h-8 w-8 text-violet-400/75" />
					<p class="mt-3 text-xs text-[#9b9ab0]">
						{appStore.locale === 'ar'
							? 'ارفع صورة واقفة بوضوح أو جرّب صورة العارض القياسية.'
							: 'Upload a clear standing photo or load the studio reference portrait.'}
					</p>
				</div>
			{/if}
		</div>

		<input
			bind:this={photoInputEl}
			type="file"
			accept="image/jpeg,image/png,image/webp"
			onchange={handlePhotoUpload}
			class="hidden"
		/>

		<div class="mt-4 flex flex-col gap-2">
			<button
				type="button"
				onclick={() => photoInputEl?.click()}
				class="min-h-10 rounded-lg border border-white/15 bg-[#141728] px-4 py-2 text-xs font-medium text-white hover:border-violet-500"
			>
				{appStore.locale === 'ar' ? 'رفع صورة من الجهاز' : 'Upload Customer Photo'}
			</button>
			<button
				type="button"
				onclick={useStudioReferencePhoto}
				class="min-h-10 rounded-lg border border-white/10 px-4 py-2 text-xs font-medium text-[#b4b3c7] hover:bg-white/5 hover:text-white"
			>
				{copy.tryOn.useSampleModel}
			</button>
		</div>

		<div class="mt-5 border-t border-white/10 pt-4">
			<h3 class="text-xs font-semibold text-white">{copy.tryOn.photoRequirementsTitle}</h3>
			<ul class="mt-2 space-y-1.5 text-xs text-[#9b9ab0]">
				{#each copy.tryOn.requirements as req (req)}
					<li class="flex items-start gap-2">
						<CheckCircle2 class="mt-0.5 h-3.5 w-3.5 shrink-0 text-violet-400" />
						<span>{req}</span>
					</li>
				{/each}
			</ul>
		</div>
	</div>

	<!-- Step 2: Select Garment & Consent -->
	<div class="flex flex-col justify-between rounded-2xl border border-white/10 bg-[#0d0f1a] p-5">
		<div>
			<h2 class="text-base font-semibold text-white">{copy.tryOn.selectProductTitle}</h2>

			{#if appStore.products.length > 0}
				<select
					aria-label={copy.tryOn.selectProductTitle}
					bind:value={selectedProductId}
					class="mt-4 w-full rounded-lg border border-white/10 bg-[#141728] px-3 py-2.5 text-sm text-white outline-none focus:border-violet-500"
				>
					{#each appStore.products as prod (prod.id)}
						<option value={prod.id}>
							{appStore.locale === 'ar' ? prod.nameAr || prod.name : prod.name} (${prod.discountPrice ?? prod.price})
						</option>
					{/each}
				</select>

				{#if selectedProduct}
					<div class="mt-4 overflow-hidden rounded-xl border border-white/10 bg-[#131626] aspect-[4/3]">
						{#if productPrimaryImage}
							<img
								src={productPrimaryImage.url}
								alt={selectedProduct.name}
								referrerPolicy="no-referrer"
								class="h-full w-full object-cover"
							/>
						{:else}
							<div class="flex h-full items-center justify-center">
								<Shirt class="h-8 w-8 text-violet-400" />
							</div>
						{/if}
					</div>
					<p class="mt-3 text-sm font-medium text-white">
						{appStore.locale === 'ar'
							? selectedProduct.nameAr || selectedProduct.name
							: selectedProduct.name}
					</p>
					<p class="mt-1 text-xs text-[#9b9ab0]">
						{appStore.locale === 'ar'
							? selectedProduct.descriptionAr || selectedProduct.description
							: selectedProduct.description}
					</p>
				{/if}
			{:else}
				<p class="mt-4 text-xs text-[#9b9ab0]">{copy.dashboard.emptyProducts}</p>
			{/if}
		</div>

		<div class="mt-6 space-y-4 border-t border-white/10 pt-4">
			{#if !appStore.session?.authenticated}
				<div class="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-200 space-y-2">
					<div class="flex items-center gap-2 font-medium">
						<ShieldCheck class="h-4 w-4 shrink-0" />
						<span>
							{appStore.locale === 'ar'
								? 'يتطلب إرسال الصور جلسة متجر موثقة على الخادم.'
								: 'Authenticated merchant session required before uploading photos.'}
						</span>
					</div>
					<button
						type="button"
						onclick={() => appStore.loginDemoAccount('noir_owner')}
						class="w-full rounded-lg bg-amber-500/20 px-3 py-1.5 text-xs font-semibold text-amber-100 hover:bg-amber-500/30"
					>
						{appStore.locale === 'ar'
							? 'تسجيل الدخول كـ Noir Atelier (Demo)'
							: 'Sign In as Noir Atelier (Demo Session)'}
					</button>
				</div>
			{/if}

			<label class="flex items-start gap-2.5 text-xs leading-relaxed text-[#b4b3c7] cursor-pointer">
				<input
					type="checkbox"
					bind:checked={consentGranted}
					class="mt-0.5 h-4 w-4 rounded border-white/20 bg-[#141728] accent-violet-600"
				/>
				<span>{copy.tryOn.consentLabel}</span>
			</label>

			<button
				type="button"
				disabled={submitting || !selectedProduct}
				onclick={handleTryItOn}
				class="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-violet-600 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-violet-500 disabled:opacity-50"
			>
				{#if submitting}
					<Loader2 class="h-4 w-4 animate-spin" />
				{:else}
					<Shirt class="h-4 w-4" />
				{/if}
				{copy.tryOn.tryItOnBtn}
			</button>
		</div>
	</div>

	<!-- Step 3: Honest Processing / Offline / Result State -->
	<div class="flex flex-col rounded-2xl border border-white/10 bg-[#0d0f1a] p-5">
		<h2 class="text-base font-semibold text-white">{copy.tryOn.statusTitle}</h2>

		<div class="mt-4 flex flex-1 flex-col justify-center rounded-xl border border-white/10 bg-[#080a14] p-5">
			{#if !currentJob}
				<div class="text-center">
					<Shirt class="mx-auto h-8 w-8 text-[#807f99]" />
					<p class="mt-3 text-xs leading-relaxed text-[#9b9ab0]">{copy.tryOn.states.idle}</p>
				</div>
			{:else if currentJob.status === 'processing'}
				<div class="text-center">
					<Loader2 class="mx-auto h-8 w-8 animate-spin text-violet-400" />
					<p class="mt-3 text-sm font-medium text-white">{copy.tryOn.states.processing}</p>
				</div>
			{:else if currentJob.status === 'provider_offline'}
				<div class="space-y-3">
					<div class="flex items-center gap-2.5 text-amber-300">
						<AlertTriangle class="h-5 w-5 shrink-0" />
						<h3 class="text-sm font-semibold">{copy.tryOn.states.provider_offline}</h3>
					</div>
					<p class="text-xs leading-relaxed text-[#b4b3c7]">
						{appStore.locale === 'ar' ? currentJob.messageAr : currentJob.messageEn}
					</p>
					<div class="rounded-lg border border-white/10 bg-[#101322] p-3 text-[11px] font-mono text-[#9b9ab0]">
						Endpoint: POST /api/tryon (multipart/form-data) -> 503 TRYON_PROVIDER_NOT_CONFIGURED
					</div>
				</div>
			{:else if currentJob.status === 'failed'}
				<div class="space-y-3">
					<div class="flex items-center gap-2.5 text-rose-400">
						<AlertCircle class="h-5 w-5 shrink-0" />
						<h3 class="text-sm font-semibold">{copy.tryOn.states.failed}</h3>
					</div>
					<p class="text-xs text-[#b4b3c7]">
						{appStore.locale === 'ar' ? currentJob.messageAr : currentJob.messageEn}
					</p>
				</div>
			{:else if currentJob.status === 'succeeded' && currentJob.resultImageUrl}
				<div class="space-y-3">
					<div class="flex items-center gap-2 text-emerald-400">
						<CheckCircle2 class="h-5 w-5" />
						<h3 class="text-sm font-semibold">{copy.tryOn.states.succeeded}</h3>
					</div>
					<img
						src={currentJob.resultImageUrl}
						alt="Virtual Try-On Result"
						referrerPolicy="no-referrer"
						class="w-full rounded-lg object-cover"
					/>
				</div>
			{/if}
		</div>
	</div>
</div>
