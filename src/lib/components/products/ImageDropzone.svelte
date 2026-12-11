<script lang="ts">
	import { Upload, Trash2, Star, Image as ImageIcon } from '@lucide/svelte';
	import type { ImageViewAngle, ProductImage } from '$lib/types/fashion';
	import { appStore } from '$lib/stores/app.svelte';
	import { getCopy } from '$lib/i18n/translations';
	import {
		cleanupOrphanedMediaAsset,
		validateAndPersistImageFile
	} from '$lib/services/storage';

	let {
		images,
		onChange
	}: {
		images: ProductImage[];
		onChange: (nextImages: ProductImage[]) => void;
	} = $props();

	let copy = $derived(getCopy(appStore.locale));
	let selectedAngle = $state<ImageViewAngle>('front');
	let isDragging = $state(false);
	let readingFiles = $state(false);
	let fileInput = $state<HTMLInputElement | null>(null);

	const angles: ImageViewAngle[] = ['front', 'back', 'side', 'detail'];

	async function processFiles(fileList: FileList | null) {
		if (!fileList || fileList.length === 0) return;
		readingFiles = true;

		let updated = [...images];
		for (let i = 0; i < fileList.length; i++) {
			const file = fileList[i];
			const angleForFile: ImageViewAngle =
				i === 0 ? selectedAngle : angles[(angles.indexOf(selectedAngle) + i) % angles.length];
			const result = await validateAndPersistImageFile(
				file,
				appStore.activeTenantId,
				angleForFile,
				updated.length === 0
			);
			if (!result.ok) {
				appStore.pushToast({
					type: 'error',
					title: appStore.locale === 'ar' ? result.errorAr : result.errorEn
				});
				continue;
			}
			updated = [...updated, result.image];
		}

		readingFiles = false;
		onChange(updated);
	}

	function handleDrop(e: DragEvent) {
		e.preventDefault();
		isDragging = false;
		processFiles(e.dataTransfer?.files ?? null);
	}

	function setPrimary(id: string) {
		onChange(
			images.map((img) => ({
				...img,
				isPrimary: img.id === id
			}))
		);
	}

	function changeAngle(id: string, angle: ImageViewAngle) {
		onChange(
			images.map((img) => (img.id === id ? { ...img, viewAngle: angle } : img))
		);
	}

	function removeImage(id: string) {
		const target = images.find((img) => img.id === id);
		const filtered = images.filter((img) => img.id !== id);
		if (filtered.length > 0 && !filtered.some((img) => img.isPrimary)) {
			filtered[0] = { ...filtered[0], isPrimary: true };
		}
		if (target) {
			void cleanupOrphanedMediaAsset(target, appStore.activeTenantId);
		}
		onChange(filtered);
	}

	function formatSize(bytes: number): string {
		if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
		return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
	}
</script>

<div class="space-y-4">
	<!-- Angle Selector Before Drop -->
	<div class="flex flex-wrap items-center justify-between gap-3">
		<span class="text-xs font-medium text-[#b4b3c7]">{copy.productForm.dropzoneAngle}</span>
		<div class="flex flex-wrap gap-1.5">
			{#each angles as angle (angle)}
				<button
					type="button"
					onclick={() => (selectedAngle = angle)}
					class="min-h-8 rounded-lg px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap {selectedAngle ===
					angle
						? 'bg-violet-600 text-white'
						: 'border border-white/10 bg-[#141728] text-[#b4b3c7] hover:text-white'}"
				>
					{copy.productForm.angles[angle]}
				</button>
			{/each}
		</div>
	</div>

	<!-- Drag & Drop Zone -->
	<div
		role="region"
		aria-label={copy.productForm.imagesSection}
		ondragover={(e) => {
			e.preventDefault();
			isDragging = true;
		}}
		ondragleave={() => (isDragging = false)}
		ondrop={handleDrop}
		class="flex flex-col items-center justify-center rounded-xl border border-dashed p-6 text-center transition-colors {isDragging
			? 'border-violet-400 bg-violet-600/10'
			: 'border-white/20 bg-[#0a0c16] hover:border-violet-500/50'}"
	>
		<input
			bind:this={fileInput}
			type="file"
			accept="image/jpeg,image/png,image/webp"
			multiple
			onchange={(e) => {
				const input = e.currentTarget as HTMLInputElement;
				processFiles(input.files);
				input.value = '';
			}}
			class="hidden"
		/>
		<div
			class="flex h-11 w-11 items-center justify-center rounded-xl bg-violet-600/15 text-violet-400"
		>
			<Upload class="h-5 w-5" />
		</div>
		<p class="mt-3 text-sm font-medium text-white">{copy.productForm.dropzoneTitle}</p>
		<p class="mt-1 text-xs text-[#9b9ab0]">{copy.productForm.imagesRule}</p>
		<button
			type="button"
			disabled={readingFiles}
			onclick={() => fileInput?.click()}
			class="mt-4 min-h-10 rounded-lg border border-white/15 bg-[#141728] px-4 py-2 text-xs font-semibold text-white transition-colors hover:border-violet-500 disabled:opacity-50"
		>
			{readingFiles ? '...' : appStore.locale === 'ar' ? 'اختيار صور من الجهاز' : 'Select Images'}
		</button>
	</div>

	<!-- Preview Grid -->
	{#if images.length > 0}
		<div class="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
			{#each images as img (img.id)}
				<div
					class="flex flex-col overflow-hidden rounded-xl border bg-[#0d0f1a] {img.isPrimary
						? 'border-violet-500/70'
						: 'border-white/10'}"
				>
					<div class="relative aspect-[4/3] w-full bg-[#141728]">
						<img
							src={img.url}
							alt={img.fileName}
							referrerPolicy="no-referrer"
							class="h-full w-full object-cover"
						/>
					</div>
					<div class="flex flex-1 flex-col justify-between gap-3 p-3">
						<div>
							<div class="flex items-center justify-between gap-2">
								<span class="truncate text-xs font-medium text-white">{img.fileName}</span>
								<span class="shrink-0 text-[11px] tabular-nums text-[#807f99]">
									{formatSize(img.sizeBytes)}
								</span>
							</div>
							{#if img.width && img.height}
								<p class="mt-0.5 text-[11px] tabular-nums text-[#807f99]">
									{img.width} × {img.height} px
								</p>
							{/if}

							<select
								aria-label={copy.productForm.dropzoneAngle}
								value={img.viewAngle}
								onchange={(e) =>
									changeAngle(img.id, (e.currentTarget as HTMLSelectElement).value as ImageViewAngle)}
								class="mt-2 w-full rounded-lg border border-white/10 bg-[#141728] px-2.5 py-1.5 text-xs text-white outline-none focus:border-violet-500"
							>
								{#each angles as angle (angle)}
									<option value={angle}>{copy.productForm.angles[angle]}</option>
								{/each}
							</select>
						</div>

						<div class="flex items-center justify-between gap-2 border-t border-white/10 pt-2.5">
							<button
								type="button"
								onclick={() => setPrimary(img.id)}
								class="inline-flex min-h-8 items-center gap-1 rounded-md px-2 py-1 text-xs font-medium transition-colors {img.isPrimary
									? 'bg-violet-600/20 text-violet-300'
									: 'text-[#9b9ab0] hover:bg-white/5 hover:text-white'}"
							>
								<Star class="h-3.5 w-3.5" />
								{img.isPrimary ? copy.productForm.primaryLabel : copy.productForm.setPrimary}
							</button>
							<button
								type="button"
								onclick={() => removeImage(img.id)}
								class="inline-flex min-h-8 items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-rose-400 hover:bg-rose-500/10"
								aria-label={copy.productForm.removeImage}
							>
								<Trash2 class="h-3.5 w-3.5" />
								{copy.productForm.removeImage}
							</button>
						</div>
					</div>
				</div>
			{/each}
		</div>
	{:else}
		<div class="flex items-center gap-2.5 rounded-xl border border-white/10 bg-[#0d0f1a] p-4 text-xs text-[#9b9ab0]">
			<ImageIcon class="h-4 w-4 shrink-0 text-[#807f99]" />
			<span>
				{appStore.locale === 'ar'
					? 'لم يتم رفع صور بعد. أضف صورة أمامية على الأقل لمعاينة المنتج.'
					: 'No images uploaded yet. Add at least a Front View photo before saving.'}
			</span>
		</div>
	{/if}
</div>
