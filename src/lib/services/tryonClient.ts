import type { TryOnJob } from '$lib/types/fashion';
import { ALLOWED_IMAGE_MIME, MAX_IMAGE_BYTES } from '$lib/services/storage';

export interface SubmitTryOnPayload {
	tenantId: string;
	productId: string;
	productName: string;
	customerPhotoFile: File | Blob | null;
	customerPhotoFileName?: string;
	customerPhotoPreviewUrl: string;
	garmentImageBlob?: Blob | null;
	garmentImageFileName?: string;
	garmentImageUrl?: string;
	consentGranted: boolean;
	timeoutMs?: number;
	fetchFn?: typeof fetch;
}

export async function submitTryOnRequest(payload: SubmitTryOnPayload): Promise<TryOnJob> {
	const baseJob: TryOnJob = {
		id: `tryon_${crypto.randomUUID().slice(0, 8)}`,
		tenantId: payload.tenantId,
		productId: payload.productId,
		customerPhotoUrl: payload.customerPhotoPreviewUrl,
		consentGranted: payload.consentGranted,
		status: 'processing',
		providerName: 'Server Proxy (/api/tryon)',
		messageEn: 'Submitting request...',
		messageAr: 'جاري إرسال الطلب...',
		createdAt: new Date().toISOString()
	};

	if (!payload.consentGranted) {
		return {
			...baseJob,
			status: 'failed',
			messageEn: 'Explicit customer consent is required before sending any image to a server endpoint.',
			messageAr: 'الموافقة الصريحة مطلوبة قبل إرسال أي صورة إلى الخادم.'
		};
	}

	const photo = payload.customerPhotoFile;
	if (!photo || photo.size <= 0) {
		return {
			...baseJob,
			status: 'failed',
			messageEn: 'Select or upload a valid customer photo file before submitting.',
			messageAr: 'يرجى رفع صورة صالحة للمستخدم قبل الإرسال.'
		};
	}

	if (photo.size > MAX_IMAGE_BYTES) {
		return {
			...baseJob,
			status: 'failed',
			messageEn: 'Customer photo exceeds the 8 MB upload limit.',
			messageAr: 'حجم صورة المستخدم يتجاوز الحد الأقصى 8 ميجابايت.'
		};
	}

	if (
		photo.type &&
		!ALLOWED_IMAGE_MIME.includes(photo.type as (typeof ALLOWED_IMAGE_MIME)[number])
	) {
		return {
			...baseJob,
			status: 'failed',
			messageEn: 'Unsupported customer photo type. Use JPG, PNG, or WEBP.',
			messageAr: 'صيغة صورة المستخدم غير مدعومة. استخدم JPG أو PNG أو WEBP.'
		};
	}

	const formData = new FormData();
	formData.append('productId', payload.productId);
	formData.append('productName', payload.productName);
	formData.append('consentGranted', 'true');
	formData.append(
		'customerPhoto',
		photo,
		payload.customerPhotoFileName || (photo instanceof File ? photo.name : 'customer_photo.jpg')
	);

	if (payload.garmentImageBlob && payload.garmentImageBlob.size > 0) {
		formData.append(
			'garmentImage',
			payload.garmentImageBlob,
			payload.garmentImageFileName || 'garment.jpg'
		);
	}
	if (payload.garmentImageUrl && !payload.garmentImageUrl.startsWith('blob:')) {
		formData.append('garmentImageUrl', payload.garmentImageUrl);
	}

	const controller = new AbortController();
	const timeoutMs = payload.timeoutMs ?? 25_000;
	const timer = setTimeout(() => controller.abort(), timeoutMs);
	const doFetch = payload.fetchFn ?? fetch;

	try {
		const res = await doFetch('/api/tryon', {
			method: 'POST',
			credentials: 'same-origin',
			body: formData,
			signal: controller.signal
		});

		const data = (await res.json().catch(() => ({}))) as {
			status?: string;
			providerName?: string;
			resultImageUrl?: string;
			messageEn?: string;
			messageAr?: string;
			error?: string;
		};

		if (res.status === 401) {
			return {
				...baseJob,
				status: 'failed',
				messageEn: data.messageEn ?? data.error ?? 'Sign in to a merchant account before submitting Virtual Try-On.',
				messageAr: data.messageAr ?? 'يرجى تسجيل الدخول لحساب التاجر قبل إرسال طلب التجربة الافتراضية.'
			};
		}

		if (res.status === 503 || data.status === 'provider_offline') {
			return {
				...baseJob,
				status: 'provider_offline',
				providerName: data.providerName ?? 'External AI Try-On API (Not Configured)',
				messageEn:
					data.messageEn ??
					'Virtual Try-On provider is not connected on the server. No synthetic result was generated.',
				messageAr:
					data.messageAr ??
					'مزود خدمة التجربة الافتراضية غير متصل على الخادم. لم يتم توليد أي نتيجة مزيفة.'
			};
		}

		if (!res.ok || data.status === 'failed') {
			return {
				...baseJob,
				status: 'failed',
				messageEn: data.messageEn ?? data.error ?? `Virtual Try-On request failed (${res.status}).`,
				messageAr: data.messageAr ?? `فشل طلب التجربة الافتراضية (${res.status}).`
			};
		}

		if (!data.resultImageUrl) {
			return {
				...baseJob,
				status: 'failed',
				messageEn: 'Server response did not include a try-on result image URL.',
				messageAr: 'لم يرجع الخادم رابط صورة النتيجة.'
			};
		}

		return {
			...baseJob,
			status: 'succeeded',
			providerName: data.providerName ?? 'Connected VTON API',
			resultImageUrl: data.resultImageUrl,
			messageEn: data.messageEn ?? 'Virtual Try-On completed.',
			messageAr: data.messageAr ?? 'اكتملت التجربة الافتراضية بنجاح.'
		};
	} catch (err) {
		const isAbort = err instanceof Error && err.name === 'AbortError';
		return {
			...baseJob,
			status: 'failed',
			messageEn: isAbort
				? `Virtual Try-On request timed out after ${Math.round(timeoutMs / 1000)}s.`
				: 'Network error reaching /api/tryon endpoint.',
			messageAr: isAbort
				? 'انتهت مهلة انتظار خادم التجربة الافتراضية.'
				: 'تعذر الاتصال بنقطة الخادم /api/tryon.'
		};
	} finally {
		clearTimeout(timer);
	}
}
