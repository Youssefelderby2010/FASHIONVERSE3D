import { json, type RequestHandler } from '@sveltejs/kit';
import { validateUploadedImageBlob } from '$lib/server/mediaValidation';
import { checkD1SchemaReady } from '$lib/server/cloudflare';
import { recordTryOnJobInDb } from '$lib/server/repositories/productsRepo';
import { verifySessionOwnsTenant } from '$lib/server/serverStore';

const UPSTREAM_TIMEOUT_MS = 20_000;

export const POST: RequestHandler = async ({ request, locals, platform }) => {
	if (!locals.session) {
		return json(
			{
				status: 'failed',
				messageEn: 'Merchant authentication is required before submitting Virtual Try-On.',
				messageAr: 'يجب تسجيل الدخول كصاحب متجر لإرسال طلب التجربة الافتراضية.'
			},
			{ status: 401 }
		);
	}

	const headerTenant = request.headers.get('x-tenant-id')?.trim();
	if (headerTenant && headerTenant !== locals.session.activeTenantId) {
		return json(
			{
				status: 'failed',
				messageEn: 'Cross-tenant header mismatch denied.',
				messageAr: 'تم رفض محاولة الوصول إلى متجر آخر.'
			},
			{ status: 403 }
		);
	}

	const ownsTenant = await verifySessionOwnsTenant(
		locals.session,
		locals.session.activeTenantId,
		platform
	);
	if (!ownsTenant) {
		return json(
			{
				status: 'failed',
				messageEn: 'Store ownership verification failed.',
				messageAr: 'فشل التحقق من ملكية المتجر.'
			},
			{ status: 403 }
		);
	}

	const tenantId = locals.session.activeTenantId;

	let formData: FormData;
	try {
		formData = await request.formData();
	} catch {
		return json(
			{
				status: 'failed',
				messageEn: 'Expected multipart/form-data request containing the customer photo.',
				messageAr: 'يجب إرسال الطلب بصيغة multipart/form-data متضمنًا صورة المستخدم.'
			},
			{ status: 400 }
		);
	}

	const consentGranted = String(formData.get('consentGranted') ?? '') === 'true';
	if (!consentGranted) {
		return json(
			{
				status: 'failed',
				messageEn: 'Customer photo upload requires explicit consent.',
				messageAr: 'يتطلب إرسال الصورة موافقة صريحة.'
			},
			{ status: 403 }
		);
	}

	const productId = String(formData.get('productId') ?? '').trim();
	const productName = String(formData.get('productName') ?? '').trim();
	const garmentImageUrl = String(formData.get('garmentImageUrl') ?? '').trim();
	const customerPhoto = formData.get('customerPhoto');
	const garmentImage = formData.get('garmentImage');

	if (!productId) {
		return json(
			{
				status: 'failed',
				messageEn: 'Target productId is required.',
				messageAr: 'معرف المنتج مطلوب.'
			},
			{ status: 400 }
		);
	}

	if (!(customerPhoto instanceof Blob)) {
		return json(
			{
				status: 'failed',
				messageEn: 'Customer photo binary file is missing from request.',
				messageAr: 'ملف صورة المستخدم مفقود من الطلب.'
			},
			{ status: 400 }
		);
	}

	const photoCheck = await validateUploadedImageBlob(customerPhoto, 'customer photo');
	if (!photoCheck.ok) {
		return json(
			{
				status: 'failed',
				messageEn: photoCheck.errorEn,
				messageAr: photoCheck.errorAr
			},
			{ status: photoCheck.status }
		);
	}

	let garmentCheck:
		| { ok: true; mimeType: string; buffer: ArrayBuffer }
		| undefined;
	if (garmentImage instanceof Blob && garmentImage.size > 0) {
		const validatedGarment = await validateUploadedImageBlob(garmentImage, 'garment photo');
		if (!validatedGarment.ok) {
			return json(
				{
					status: 'failed',
					messageEn: validatedGarment.errorEn,
					messageAr: validatedGarment.errorAr
				},
				{ status: validatedGarment.status }
			);
		}
		garmentCheck = validatedGarment;
	}

	const tryOnUrl = platform?.env?.TRYON_API_URL || process.env.TRYON_API_URL;
	const tryOnKey = platform?.env?.TRYON_API_KEY || process.env.TRYON_API_KEY;
	const jobId = `job_${crypto.randomUUID().slice(0, 10)}`;

	// Never fabricate AI try-on results when no external provider is configured.
	if (!tryOnUrl || !tryOnKey) {
		const db = platform?.env?.DB;
		if (db && (await checkD1SchemaReady(db))) {
			await recordTryOnJobInDb(db, {
				id: jobId,
				tenantId,
				productId,
				status: 'provider_offline',
				provider: 'unconfigured',
				consentGranted: true,
				errorMessage: 'TRYON_API_URL / TRYON_API_KEY not configured'
			}).catch(() => undefined);
		}

		return json(
			{
				status: 'provider_offline',
				code: 'TRYON_PROVIDER_NOT_CONFIGURED',
				providerName: 'External AI Try-On Provider (Disconnected)',
				receivedCustomerPhotoBytes: photoCheck.buffer.byteLength,
				receivedCustomerPhotoMime: photoCheck.mimeType,
				messageEn:
					'Customer photo validated on server, but TRYON_API_URL / TRYON_API_KEY are not configured. No synthetic result generated.',
				messageAr:
					'تم استلام صورة المستخدم والتحقق منها على الخادم، لكن متغيرات TRYON_API_URL / TRYON_API_KEY غير مضبوطة، ولم يتم توليد أي نتيجة وهمية.'
			},
			{ status: 503 }
		);
	}

	const upstreamForm = new FormData();
	upstreamForm.append('tenant_id', tenantId);
	upstreamForm.append('product_id', productId);
	upstreamForm.append('product_name', productName);
	upstreamForm.append(
		'customer_photo',
		new Blob([photoCheck.buffer], { type: photoCheck.mimeType }),
		customerPhoto instanceof File ? customerPhoto.name : 'customer_photo.jpg'
	);

	if (garmentCheck) {
		upstreamForm.append(
			'garment_image',
			new Blob([garmentCheck.buffer], { type: garmentCheck.mimeType }),
			garmentImage instanceof File ? garmentImage.name : 'garment.jpg'
		);
	} else if (garmentImageUrl) {
		upstreamForm.append('garment_image_url', garmentImageUrl);
	}

	try {
		const upstream = await fetch(tryOnUrl, {
			method: 'POST',
			headers: {
				Authorization: `Bearer ${tryOnKey}`,
				'X-Tenant-Id': tenantId
			},
			body: upstreamForm,
			signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS)
		});

		if (!upstream.ok) {
			return json(
				{
					status: 'failed',
					messageEn: `Upstream Virtual Try-On provider returned ${upstream.status}.`,
					messageAr: `أعاد مزود التجربة الافتراضية رمز خطأ ${upstream.status}.`
				},
				{ status: 502 }
			);
		}

		const result = (await upstream.json()) as { resultImageUrl?: string };
		if (!result.resultImageUrl) {
			return json(
				{
					status: 'failed',
					messageEn: 'Upstream provider did not return a resultImageUrl.',
					messageAr: 'لم يرجع مزود الخدمة رابط الصورة الناتجة.'
				},
				{ status: 502 }
			);
		}

		return json({
			status: 'succeeded',
			providerName: 'Configured VTON Provider',
			resultImageUrl: result.resultImageUrl,
			messageEn: 'Virtual Try-On completed.',
			messageAr: 'اكتملت التجربة الافتراضية.'
		});
	} catch (err) {
		const isTimeout =
			err instanceof Error && (err.name === 'TimeoutError' || err.name === 'AbortError');
		return json(
			{
				status: 'failed',
				messageEn: isTimeout
					? 'External Virtual Try-On API timed out.'
					: 'Unable to reach external Virtual Try-On API.',
				messageAr: isTimeout
					? 'انتهت مهلة انتظار مزود التجربة الافتراضية الخارجي.'
					: 'تعذر الوصول إلى خادم التجربة الافتراضية الخارجي.'
			},
			{ status: isTimeout ? 504 : 502 }
		);
	}
};
