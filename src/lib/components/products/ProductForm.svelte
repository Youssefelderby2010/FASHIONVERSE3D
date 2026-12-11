<script lang="ts">
	import { goto } from '$app/navigation';
	import { Box, Plus, X, Trash2, ShieldCheck } from '@lucide/svelte';
	import type {
		ExperienceType,
		Model3DAsset,
		Product,
		ProductCategory,
		ProductColor,
		ProductFormDraft,
		ProductImage,
		ProductSize
	} from '$lib/types/fashion';
	import { appStore } from '$lib/stores/app.svelte';
	import { getCopy } from '$lib/i18n/translations';
	import {
		cleanupOrphanedMediaAsset,
		validateAndPersistModelAsset
	} from '$lib/services/storage';
	import { StorageQuotaError } from '$lib/services/mediaDb';
	import ImageDropzone from './ImageDropzone.svelte';

	let {
		mode = 'create',
		existingProduct = null
	}: {
		mode?: 'create' | 'edit';
		existingProduct?: Product | null;
	} = $props();

	let copy = $derived(getCopy(appStore.locale));

	const allSizes: ProductSize[] = ['XS', 'S', 'M', 'L', 'XL', 'XXL', 'One Size'];
	const categories: ProductCategory[] = ['men', 'women', 'kids', 'accessories'];

	import { untrack } from 'svelte';

	const initialSource = untrack(() => ({
		name: existingProduct?.name ?? appStore.draft.name,
		nameAr: existingProduct?.nameAr ?? appStore.draft.nameAr,
		description: existingProduct?.description ?? appStore.draft.description,
		descriptionAr: existingProduct?.descriptionAr ?? appStore.draft.descriptionAr,
		price: existingProduct ? String(existingProduct.price) : appStore.draft.price,
		discountPrice:
			existingProduct?.discountPrice != null
				? String(existingProduct.discountPrice)
				: appStore.draft.discountPrice,
		category: existingProduct?.category ?? appStore.draft.category,
		sizes: [...(existingProduct?.sizes ?? appStore.draft.sizes)],
		colors: [...(existingProduct?.colors ?? appStore.draft.colors)],
		stock: existingProduct ? String(existingProduct.stock) : appStore.draft.stock,
		experienceType: existingProduct?.experienceType ?? appStore.draft.experienceType,
		images: [...(existingProduct?.images ?? appStore.draft.images)],
		model3D: existingProduct?.model3D ?? appStore.draft.model3D
	}));

	let name = $state(initialSource.name);
	let nameAr = $state(initialSource.nameAr);
	let description = $state(initialSource.description);
	let descriptionAr = $state(initialSource.descriptionAr);
	let price = $state(initialSource.price);
	let discountPrice = $state(initialSource.discountPrice);
	let category = $state<ProductCategory>(initialSource.category);
	let sizes = $state<ProductSize[]>(initialSource.sizes);
	let colors = $state<ProductColor[]>(initialSource.colors);
	let stock = $state(initialSource.stock);
	let experienceType = $state<ExperienceType>(initialSource.experienceType);
	let images = $state<ProductImage[]>(initialSource.images);
	let model3D = $state<Model3DAsset | null>(initialSource.model3D);

	let newColorName = $state('');
	let newColorHex = $state('#7c3aed');
	let formError = $state<string | null>(null);
	let saving = $state(false);
	let uploadingModel = $state(false);
	let modelInputEl = $state<HTMLInputElement | null>(null);

	function syncDraft() {
		if (mode !== 'create') return;
		const patch: Partial<ProductFormDraft> = {
			name,
			nameAr,
			description,
			descriptionAr,
			price,
			discountPrice,
			category,
			sizes,
			colors,
			stock,
			experienceType,
			images,
			model3D
		};
		appStore.updateDraft(patch);
	}

	$effect(() => {
		// Automatically save draft as merchant navigates between pages
		name;
		nameAr;
		description;
		descriptionAr;
		price;
		discountPrice;
		category;
		sizes;
		colors;
		stock;
		experienceType;
		images;
		model3D;
		untrack(() => {
			syncDraft();
		});
	});

	function toggleSize(size: ProductSize) {
		if (sizes.includes(size)) {
			if (sizes.length > 1) sizes = sizes.filter((s) => s !== size);
		} else {
			sizes = [...sizes, size];
		}
	}

	function addColor() {
		const trimmed = newColorName.trim();
		if (!trimmed) return;
		colors = [
			...colors,
			{
				id: `c_${crypto.randomUUID().slice(0, 6)}`,
				name: trimmed,
				nameAr: trimmed,
				hex: newColorHex
			}
		];
		newColorName = '';
	}

	function removeColor(id: string) {
		if (colors.length <= 1) return;
		colors = colors.filter((c) => c.id !== id);
	}

	async function handleModelUpload(e: Event) {
		const input = e.currentTarget as HTMLInputElement;
		const file = input.files?.[0];
		if (!file) return;
		uploadingModel = true;
		const res = await validateAndPersistModelAsset(file, appStore.activeTenantId, {
			productIdHint: existingProduct?.id
		});
		uploadingModel = false;
		if (!res.ok) {
			appStore.pushToast({
				type: 'error',
				title: appStore.locale === 'ar' ? res.errorAr : res.errorEn
			});
			input.value = '';
			return;
		}
		if (model3D) {
			void cleanupOrphanedMediaAsset(model3D, appStore.activeTenantId);
		}
		model3D = res.asset;
		appStore.pushToast({
			type: 'success',
			title: appStore.locale === 'ar' ? 'تم إرفاق المجسم وحفظه بنجاح' : '3D GLB/glTF asset persisted'
		});
		input.value = '';
	}

	function handleRemoveModel() {
		if (model3D) {
			void cleanupOrphanedMediaAsset(model3D, appStore.activeTenantId);
		}
		model3D = null;
	}

	function handleResetDraft() {
		appStore.resetDraft();
		name = '';
		nameAr = '';
		description = '';
		descriptionAr = '';
		price = '';
		discountPrice = '';
		category = 'women';
		sizes = ['S', 'M', 'L'];
		colors = [{ id: 'c_default', name: 'Obsidian', nameAr: 'أوابسيديان', hex: '#141728' }];
		stock = '15';
		experienceType = 'both';
		images = [];
		model3D = null;
		formError = null;
	}

	async function handleSubmit(e: SubmitEvent) {
		e.preventDefault();
		formError = null;

		const numericPrice = Number(price);
		const numericDiscount = discountPrice.trim() ? Number(discountPrice) : null;
		const numericStock = Number(stock);

		if (!appStore.session?.authenticated) {
			formError =
				appStore.locale === 'ar'
					? 'يرجى تسجيل الدخول بحساب التاجر أولاً قبل حفظ المنتج.'
					: 'Sign in with a merchant account before saving products.';
			return;
		}

		if (!name.trim()) {
			formError =
				appStore.locale === 'ar'
					? 'يرجى إدخال اسم المنتج.'
					: 'Product name is required.';
			return;
		}
		if (!Number.isFinite(numericPrice) || numericPrice <= 0) {
			formError =
				appStore.locale === 'ar'
					? 'يرجى إدخال سعر صحيح أكبر من صفر.'
					: 'Enter a valid price greater than 0.';
			return;
		}
		if (numericDiscount !== null && (!Number.isFinite(numericDiscount) || numericDiscount >= numericPrice)) {
			formError =
				appStore.locale === 'ar'
					? 'يجب أن يكون السعر بعد الخصم أقل من السعر الأساسي.'
					: 'Discount price must be lower than the regular price.';
			return;
		}
		if (!Number.isInteger(numericStock) || numericStock < 0) {
			formError =
				appStore.locale === 'ar'
					? 'يرجى إدخال كمية مخزون صحيحة.'
					: 'Enter a valid non-negative stock quantity.';
			return;
		}
		if (images.length === 0) {
			formError =
				appStore.locale === 'ar'
					? 'ارفع صورة واحدة للمنتج على الأقل قبل الحفظ.'
					: 'Upload at least one product image before saving.';
			return;
		}

		saving = true;
		try {
			if (mode === 'edit' && existingProduct) {
				await appStore.updateProduct(existingProduct.id, {
					name: name.trim(),
					nameAr: nameAr.trim() || name.trim(),
					description: description.trim() || name.trim(),
					descriptionAr: descriptionAr.trim() || description.trim() || name.trim(),
					price: numericPrice,
					discountPrice: numericDiscount,
					category,
					sizes,
					colors,
					stock: numericStock,
					images,
					model3D,
					experienceType,
					studioStatus: model3D ? 'published' : 'ready_for_api'
				});
				appStore.pushToast({
					type: 'success',
					title: appStore.locale === 'ar' ? 'تم تحديث المنتج' : 'Product updated'
				});
				goto('/dashboard');
				return;
			}

			const created = await appStore.addProduct({
				sku: `FV-${Math.floor(1000 + Math.random() * 9000)}`,
				name: name.trim(),
				nameAr: nameAr.trim() || name.trim(),
				description: description.trim() || name.trim(),
				descriptionAr: descriptionAr.trim() || description.trim() || name.trim(),
				price: numericPrice,
				discountPrice: numericDiscount,
				category,
				sizes,
				colors,
				stock: numericStock,
				images,
				model3D,
				experienceType,
				studioStatus: model3D ? 'published' : 'ready_for_api',
				isDemoData: false
			});

			appStore.pushToast({
				type: 'success',
				title: appStore.locale === 'ar' ? 'تم حفظ المنتج في المتجر' : 'Product saved to store',
				description: created.name
			});
			goto('/dashboard');
		} catch (err) {
			const msg =
				err instanceof StorageQuotaError
					? appStore.locale === 'ar'
						? err.messageAr
						: err.messageEn
					: err instanceof Error
						? err.message
						: appStore.locale === 'ar'
							? 'فشل حفظ المنتج.'
							: 'Failed to save product.';
			formError = msg;
			appStore.pushToast({
				type: 'error',
				title: appStore.locale === 'ar' ? 'فشل حفظ المنتج' : 'Product Save Failed',
				description: msg
			});
		} finally {
			saving = false;
		}
	}
</script>

<form onsubmit={handleSubmit} class="space-y-8">
	<div class="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-6">
		<div>
			<h1 class="font-display text-2xl font-semibold text-white sm:text-3xl">
				{mode === 'edit' ? copy.productForm.editTitle : copy.productForm.createTitle}
			</h1>
			<p class="mt-1 text-sm text-[#9b9ab0]">{copy.productForm.subtitle}</p>
		</div>

		{#if mode === 'create'}
			<button
				type="button"
				onclick={handleResetDraft}
				class="min-h-10 rounded-lg border border-white/10 px-4 py-2 text-xs font-medium text-[#d8d7e8] hover:bg-white/5"
			>
				{copy.productForm.resetDraft}
			</button>
		{/if}
	</div>

	{#if !appStore.session?.authenticated}
		<div
			class="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-500/35 bg-amber-500/10 p-4 text-xs text-amber-100"
		>
			<div class="flex items-center gap-2.5">
				<ShieldCheck class="h-4 w-4 shrink-0 text-amber-300" />
				<span>
					{appStore.locale === 'ar'
						? 'سجّل الدخول بحساب تاجر موثق لحفظ المنتجات أو تعديلها في هذا المتجر.'
						: 'Sign in with a verified merchant session to save or update catalog products.'}
				</span>
			</div>
			<button
				type="button"
				onclick={() => appStore.loginDemoAccount('noir_owner')}
				class="rounded-lg bg-amber-500/20 px-3 py-1.5 font-semibold text-amber-100 hover:bg-amber-500/30"
			>
				{appStore.locale === 'ar' ? 'تسجيل دخول Noir Atelier' : 'Sign In as Noir Atelier'}
			</button>
		</div>
	{/if}

	{#if formError}
		<div
			role="alert"
			class="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-200"
		>
			{formError}
		</div>
	{/if}

	<!-- Section 1: Basic Info -->
	<section class="rounded-2xl border border-white/10 bg-[#0d0f1a] p-5 sm:p-6">
		<h2 class="text-base font-semibold text-white">{copy.productForm.basicInfo}</h2>
		<div class="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
			<div>
				<label for="prod-name-en" class="block text-xs font-medium text-[#b4b3c7]">
					{copy.productForm.nameEn}
				</label>
				<input
					id="prod-name-en"
					type="text"
					required
					bind:value={name}
					placeholder="e.g. Sculpted Cashmere Overcoat"
					class="mt-1.5 w-full rounded-lg border border-white/10 bg-[#141728] px-3.5 py-2.5 text-sm text-white outline-none focus:border-violet-500"
				/>
			</div>
			<div>
				<label for="prod-name-ar" class="block text-xs font-medium text-[#b4b3c7]">
					{copy.productForm.nameAr}
				</label>
				<input
					id="prod-name-ar"
					type="text"
					bind:value={nameAr}
					placeholder="مثال: معطف كشمير مفصّل"
					class="mt-1.5 w-full rounded-lg border border-white/10 bg-[#141728] px-3.5 py-2.5 text-sm text-white outline-none focus:border-violet-500"
				/>
			</div>
			<div>
				<label for="prod-desc-en" class="block text-xs font-medium text-[#b4b3c7]">
					{copy.productForm.descEn}
				</label>
				<textarea
					id="prod-desc-en"
					rows={3}
					bind:value={description}
					class="mt-1.5 w-full rounded-lg border border-white/10 bg-[#141728] px-3.5 py-2.5 text-sm text-white outline-none focus:border-violet-500"
				></textarea>
			</div>
			<div>
				<label for="prod-desc-ar" class="block text-xs font-medium text-[#b4b3c7]">
					{copy.productForm.descAr}
				</label>
				<textarea
					id="prod-desc-ar"
					rows={3}
					bind:value={descriptionAr}
					class="mt-1.5 w-full rounded-lg border border-white/10 bg-[#141728] px-3.5 py-2.5 text-sm text-white outline-none focus:border-violet-500"
				></textarea>
			</div>
		</div>
	</section>

	<!-- Section 2: Pricing, Category, Sizes, Colors -->
	<section class="rounded-2xl border border-white/10 bg-[#0d0f1a] p-5 sm:p-6">
		<h2 class="text-base font-semibold text-white">{copy.productForm.pricingInventory}</h2>
		<div class="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
			<div>
				<label for="prod-price" class="block text-xs font-medium text-[#b4b3c7]">
					{copy.productForm.price}
				</label>
				<input
					id="prod-price"
					type="number"
					min="1"
					step="0.01"
					required
					bind:value={price}
					placeholder="480"
					class="mt-1.5 w-full rounded-lg border border-white/10 bg-[#141728] px-3.5 py-2.5 text-sm tabular-nums text-white outline-none focus:border-violet-500"
				/>
			</div>
			<div>
				<label for="prod-discount" class="block text-xs font-medium text-[#b4b3c7]">
					{copy.productForm.discountPrice}
				</label>
				<input
					id="prod-discount"
					type="number"
					min="0"
					step="0.01"
					bind:value={discountPrice}
					placeholder="395"
					class="mt-1.5 w-full rounded-lg border border-white/10 bg-[#141728] px-3.5 py-2.5 text-sm tabular-nums text-white outline-none focus:border-violet-500"
				/>
			</div>
			<div>
				<label for="prod-category" class="block text-xs font-medium text-[#b4b3c7]">
					{copy.productForm.category}
				</label>
				<select
					id="prod-category"
					bind:value={category}
					class="mt-1.5 w-full rounded-lg border border-white/10 bg-[#141728] px-3.5 py-2.5 text-sm text-white outline-none focus:border-violet-500"
				>
					{#each categories as cat (cat)}
						<option value={cat}>{copy.home.categories[cat]}</option>
					{/each}
				</select>
			</div>
			<div>
				<label for="prod-stock" class="block text-xs font-medium text-[#b4b3c7]">
					{copy.productForm.stock}
				</label>
				<input
					id="prod-stock"
					type="number"
					min="0"
					step="1"
					required
					bind:value={stock}
					class="mt-1.5 w-full rounded-lg border border-white/10 bg-[#141728] px-3.5 py-2.5 text-sm tabular-nums text-white outline-none focus:border-violet-500"
				/>
			</div>
		</div>

		<!-- Sizes -->
		<div class="mt-6">
			<span class="block text-xs font-medium text-[#b4b3c7]">{copy.productForm.sizes}</span>
			<div class="mt-2 flex flex-wrap gap-2">
				{#each allSizes as size (size)}
					<button
						type="button"
						onclick={() => toggleSize(size)}
						class="min-h-9 rounded-lg border px-3.5 py-1.5 text-xs font-medium transition-colors {sizes.includes(
							size
						)
							? 'border-violet-500 bg-violet-600/20 text-white'
							: 'border-white/10 bg-[#141728] text-[#9b9ab0] hover:text-white'}"
					>
						{size}
					</button>
				{/each}
			</div>
		</div>

		<!-- Colors -->
		<div class="mt-6">
			<span class="block text-xs font-medium text-[#b4b3c7]">{copy.productForm.colors}</span>
			<div class="mt-2 flex flex-wrap items-center gap-2">
				{#each colors as color (color.id)}
					<div
						class="inline-flex items-center gap-2 rounded-lg border border-white/10 bg-[#141728] px-3 py-1.5 text-xs text-white"
					>
						<span
							class="h-3.5 w-3.5 rounded-full border border-white/20"
							style="background-color: {color.hex}"
						></span>
						<span>{appStore.locale === 'ar' ? color.nameAr : color.name}</span>
						{#if colors.length > 1}
							<button
								type="button"
								onclick={() => removeColor(color.id)}
								class="text-[#9b9ab0] hover:text-rose-400"
								aria-label="Remove color"
							>
								<X class="h-3 w-3" />
							</button>
						{/if}
					</div>
				{/each}
			</div>
			<div class="mt-3 flex flex-wrap items-center gap-2">
				<input
					type="color"
					bind:value={newColorHex}
					aria-label="Color swatch"
					class="h-10 w-12 cursor-pointer rounded-lg border border-white/10 bg-[#141728] p-1"
				/>
				<input
					type="text"
					bind:value={newColorName}
					placeholder={copy.productForm.addColorName}
					class="min-h-10 w-44 rounded-lg border border-white/10 bg-[#141728] px-3 py-2 text-xs text-white outline-none focus:border-violet-500"
				/>
				<button
					type="button"
					onclick={addColor}
					class="inline-flex min-h-10 items-center gap-1 rounded-lg border border-white/10 bg-[#141728] px-3.5 py-2 text-xs font-medium text-white hover:border-violet-500"
				>
					<Plus class="h-3.5 w-3.5" />
					{copy.productForm.addColorBtn}
				</button>
			</div>
		</div>
	</section>

	<!-- Section 3: Multi-Angle Product Images -->
	<section class="rounded-2xl border border-white/10 bg-[#0d0f1a] p-5 sm:p-6">
		<h2 class="mb-4 text-base font-semibold text-white">{copy.productForm.imagesSection}</h2>
		<ImageDropzone {images} onChange={(next) => (images = next)} />
	</section>

	<!-- Section 4: Optional GLB / glTF 3D Asset -->
	<section class="rounded-2xl border border-white/10 bg-[#0d0f1a] p-5 sm:p-6">
		<div class="flex flex-wrap items-center justify-between gap-4">
			<div>
				<h2 class="text-base font-semibold text-white">{copy.productForm.model3dSection}</h2>
				<p class="mt-1 text-xs text-[#9b9ab0]">{copy.productForm.model3dDesc}</p>
			</div>
			<input
				bind:this={modelInputEl}
				type="file"
				accept=".glb,.gltf"
				onchange={handleModelUpload}
				class="hidden"
			/>
			<button
				type="button"
				disabled={uploadingModel}
				onclick={() => modelInputEl?.click()}
				class="inline-flex min-h-10 items-center gap-2 rounded-lg border border-white/15 bg-[#141728] px-4 py-2 text-xs font-medium text-white hover:border-violet-500 disabled:opacity-50"
			>
				<Box class="h-4 w-4 text-violet-400" />
				{uploadingModel ? '...' : copy.productForm.uploadGlb}
			</button>
		</div>

		{#if model3D}
			<div
				class="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-violet-500/30 bg-violet-600/10 px-4 py-3 text-xs"
			>
				<div class="flex items-center gap-2.5 text-white">
					<Box class="h-4 w-4 text-violet-300" />
					<span class="font-medium">{model3D.fileName}</span>
					<span class="text-[#b4b3c7] tabular-nums">
						· {model3D.format.toUpperCase()} · {Math.round(model3D.sizeBytes / 1024)} KB
					</span>
				</div>
				<button
					type="button"
					onclick={handleRemoveModel}
					class="inline-flex items-center gap-1 text-rose-300 hover:text-rose-200"
				>
					<Trash2 class="h-3.5 w-3.5" />
					{copy.common.delete}
				</button>
			</div>
		{/if}
	</section>

	<div class="flex flex-wrap items-center justify-end gap-3">
		<a
			href="/dashboard"
			class="inline-flex min-h-11 items-center rounded-lg border border-white/10 px-5 py-2.5 text-sm font-medium text-[#d8d7e8] hover:bg-white/5"
		>
			{copy.common.cancel}
		</a>
		<button
			type="submit"
			disabled={saving}
			class="inline-flex min-h-11 items-center rounded-lg bg-violet-600 px-6 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-violet-500 disabled:opacity-50"
		>
			{saving ? '...' : mode === 'edit' ? copy.productForm.submitUpdate : copy.productForm.submitCreate}
		</button>
	</div>
</form>
