import type {
	ExperienceType,
	ImageReadinessCheck,
	ProductImage,
	Model3DAsset,
	StudioReadinessReport
} from '$lib/types/fashion';

export function analyzeStudioReadiness(
	images: ProductImage[],
	model3D: Model3DAsset | null,
	experienceType: ExperienceType
): StudioReadinessReport {
	const hasFront = images.some((img) => img.viewAngle === 'front');
	const hasBack = images.some((img) => img.viewAngle === 'back');
	const hasSide = images.some((img) => img.viewAngle === 'side');
	const hasDetail = images.some((img) => img.viewAngle === 'detail');

	const highResImages = images.filter(
		(img) => (img.width ?? 0) >= 600 && (img.height ?? 0) >= 600
	);
	const allDimensionsKnown = images.every((img) => img.width && img.height);
	const highResOk =
		images.length > 0 && (!allDimensionsKnown || highResImages.length === images.length);

	const validFormats = images.every((img) =>
		['image/jpeg', 'image/png', 'image/webp'].includes(img.mimeType)
	);

	const checks: ImageReadinessCheck[] = [
		{
			id: 'front-view',
			labelEn: 'Front View Garment Frame',
			labelAr: 'صورة الواجهة الأمامية',
			passed: hasFront,
			detailEn: hasFront
				? 'Front view detected for garment alignment.'
				: 'Required: Upload a clear Front View photo.',
			detailAr: hasFront
				? 'تم رصد صورة الواجهة الأمامية لمحاذاة القطعة.'
				: 'مطلوب: ارفع صورة واضحة للواجهة الأمامية.'
		},
		{
			id: 'multi-angle',
			labelEn: 'Multi-Angle Coverage (Back / Side / Detail)',
			labelAr: 'تغطية الزوايا المتعددة (خلفي / جانبي / تفاصيل)',
			passed: hasBack && hasSide,
			detailEn:
				hasBack && hasSide
					? `Angles captured: ${[
							hasFront && 'Front',
							hasBack && 'Back',
							hasSide && 'Side',
							hasDetail && 'Detail'
						]
							.filter(Boolean)
							.join(' · ')}`
					: 'Add Back and Side views for full 3D reconstruction readiness.',
			detailAr:
				hasBack && hasSide
					? 'الزوايا الأساسية متوفرة لإعادة البناء ثلاثي الأبعاد.'
					: 'أضف زاوية خلفية وجانبية لرفع جاهزية التحويل ثلاثي الأبعاد.'
		},
		{
			id: 'resolution',
			labelEn: 'Image Resolution & Format Validation',
			labelAr: 'التحقق من الدقة وصيغة الملفات',
			passed: images.length > 0 && validFormats && highResOk,
			detailEn:
				images.length === 0
					? 'No garment images uploaded yet.'
					: validFormats
						? `${images.length} validated image(s) in JPG/PNG/WEBP.`
						: 'Unsupported format detected.',
			detailAr:
				images.length === 0
					? 'لم يتم رفع صور للمنتج بعد.'
					: validFormats
						? `تم التحقق من ${images.length} صورة بصيغ مدعومة.`
						: 'توجد صيغة غير مدعومة.'
		},
		{
			id: 'mesh-3d',
			labelEn: '3D GLB / glTF Asset Attachment',
			labelAr: 'مرفق المجسم ثلاثي الأبعاد (GLB / glTF)',
			passed: Boolean(model3D && model3D.ready),
			detailEn: model3D
				? `Attached ${model3D.fileName} (${model3D.format.toUpperCase()}).`
				: 'No GLB mesh attached yet — ready for external 3D pipeline or manual GLB upload.',
			detailAr: model3D
				? `تم إرفاق ${model3D.fileName} بنجاح.`
				: 'لا يوجد ملف GLB مرفق بعد — جاهز للربط الخارجي أو الرفع اليدوي.'
		}
	];

	const passedCount = checks.filter((c) => c.passed).length;
	const scorePercent = Math.round((passedCount / checks.length) * 100);

	const readyForTryOn = hasFront && validFormats && images.length > 0;
	const readyFor3D =
		Boolean(model3D && model3D.ready) || (hasFront && hasBack && hasSide && validFormats);

	if (experienceType === 'virtual_try_on') {
		return { scorePercent, readyFor3D, readyForTryOn, checks };
	}

	return { scorePercent, readyFor3D, readyForTryOn, checks };
}
