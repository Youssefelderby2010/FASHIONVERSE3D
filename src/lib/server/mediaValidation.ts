import { validateGlbBuffer, validateGltfJsonText } from '$lib/services/glbUtils';

export const SERVER_MAX_IMAGE_BYTES = 8 * 1024 * 1024;
export const SERVER_MAX_MODEL_BYTES = 35 * 1024 * 1024;

export type ValidatedImageMime = 'image/jpeg' | 'image/png' | 'image/webp';

export function detectImageMimeFromBytes(bytes: Uint8Array): ValidatedImageMime | null {
	if (bytes.length < 12) return null;
	// JPEG: FF D8 FF
	if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
		return 'image/jpeg';
	}
	// PNG: 89 50 4E 47 0D 0A 1A 0A
	if (
		bytes[0] === 0x89 &&
		bytes[1] === 0x50 &&
		bytes[2] === 0x4e &&
		bytes[3] === 0x47 &&
		bytes[4] === 0x0d &&
		bytes[5] === 0x0a &&
		bytes[6] === 0x1a &&
		bytes[7] === 0x0a
	) {
		return 'image/png';
	}
	// WEBP: "RIFF" .... "WEBP"
	if (
		bytes[0] === 0x52 &&
		bytes[1] === 0x49 &&
		bytes[2] === 0x46 &&
		bytes[3] === 0x46 &&
		bytes[8] === 0x57 &&
		bytes[9] === 0x45 &&
		bytes[10] === 0x42 &&
		bytes[11] === 0x50
	) {
		return 'image/webp';
	}
	return null;
}

export async function validateUploadedImageBlob(
	file: File | Blob,
	label = 'image'
): Promise<
	| { ok: true; mimeType: ValidatedImageMime; buffer: ArrayBuffer }
	| { ok: false; status: number; errorEn: string; errorAr: string }
> {
	if (file.size <= 0) {
		return {
			ok: false,
			status: 400,
			errorEn: `Uploaded ${label} file is empty.`,
			errorAr: 'ملف الصورة المرفوع فارغ.'
		};
	}

	if (file.size > SERVER_MAX_IMAGE_BYTES) {
		return {
			ok: false,
			status: 413,
			errorEn: `Uploaded ${label} exceeds the 8 MB server limit.`,
			errorAr: 'حجم الصورة يتجاوز الحد الأقصى المسموح به (8 ميجابايت).'
		};
	}

	const buffer = await file.arrayBuffer();
	const bytes = new Uint8Array(buffer);
	const detectedMime = detectImageMimeFromBytes(bytes);

	if (!detectedMime) {
		return {
			ok: false,
			status: 415,
			errorEn: `Invalid ${label} file signature. Only genuine JPG, PNG, and WEBP images are accepted.`,
			errorAr: 'بصمة الصورة غير صالحة. يتم قبول ملفات JPG و PNG و WEBP الحقيقية فقط.'
		};
	}

	return { ok: true, mimeType: detectedMime, buffer };
}

export async function validateUploadedModelBlob(
	file: File,
	formatHint?: string
): Promise<
	| { ok: true; format: 'glb' | 'gltf'; mimeType: string; buffer: ArrayBuffer }
	| { ok: false; status: number; errorEn: string; errorAr: string }
> {
	const lower = (file.name || formatHint || '').toLowerCase();
	const format = lower.endsWith('.glb') ? 'glb' : lower.endsWith('.gltf') ? 'gltf' : null;
	if (!format) {
		return {
			ok: false,
			status: 415,
			errorEn: 'Unsupported 3D format. Only .glb and .gltf are permitted.',
			errorAr: 'صيغة المجسم غير مدعومة. يُسمح فقط بملفات .glb و .gltf.'
		};
	}

	if (file.size <= 0 || file.size > SERVER_MAX_MODEL_BYTES) {
		return {
			ok: false,
			status: file.size > SERVER_MAX_MODEL_BYTES ? 413 : 400,
			errorEn: '3D model must be between 1 byte and 35 MB.',
			errorAr: 'حجم المجسم يجب أن يكون أقل من 35 ميجابايت.'
		};
	}

	const buffer = await file.arrayBuffer();
	const check =
		format === 'glb'
			? validateGlbBuffer(buffer)
			: validateGltfJsonText(new TextDecoder().decode(buffer), file.size);

	if (!check.valid) {
		return {
			ok: false,
			status: 400,
			errorEn: check.errorEn ?? 'Corrupted 3D asset.',
			errorAr: check.errorAr ?? 'ملف المجسم غير صالح.'
		};
	}

	return {
		ok: true,
		format,
		mimeType: format === 'glb' ? 'model/gltf-binary' : 'model/gltf+json',
		buffer
	};
}
