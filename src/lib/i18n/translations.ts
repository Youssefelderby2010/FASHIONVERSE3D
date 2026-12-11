import type { Locale } from '$lib/types/fashion';

export const translations = {
	en: {
		brand: 'FASHIONVERSE 3D',
		slogan: 'Wear It Before You Buy It.',
		nav: {
			home: 'Storefront',
			dashboard: 'Merchant Console',
			addProduct: 'Add Product',
			studio: 'AI Studio',
			viewer: '3D Viewer',
			tryOn: 'Virtual Try-On'
		},
		common: {
			demoBadge: 'Demo Storefront Data',
			tenantLabel: 'Active Store',
			switchStore: 'Switch Storefront',
			createStore: 'Create Storefront',
			save: 'Save',
			cancel: 'Cancel',
			delete: 'Delete',
			edit: 'Edit',
			view3d: 'Inspect 3D',
			tryOnAction: 'Try It On',
			published: 'Published',
			draft: 'Draft',
			readyForApi: 'Awaiting AI Pipeline',
			inStock: 'In Stock',
			outOfStock: 'Out of Stock',
			close: 'Close',
			confirm: 'Confirm',
			currency: 'USD',
			required: 'Required',
			optional: 'Optional',
			languageToggle: 'العربية'
		},
		home: {
			eyebrow: 'Multi-Tenant Fashion Technology Platform',
			heroTitle: 'Spatial commerce for modern fashion houses.',
			heroSubtitle:
				'Upload garment photography from four angles, inspect real-time GLB 3D silhouettes, and prepare your catalog for server-backed AI Virtual Try-On.',
			primaryCta: 'Launch Merchant Console',
			secondaryCta: 'Explore 3D Viewer',
			tryOnSectionTitle: 'Virtual Try-On Architecture',
			tryOnSectionDesc:
				'Consent-first customer garment fitting routed through isolated Cloudflare Workers endpoints. Ready to connect your VTON inference provider without exposing credentials in the browser.',
			viewerSectionTitle: 'Interactive 3D Garment Viewport',
			viewerSectionDesc:
				'Built on Three.js with studio PBR lighting, touch orbit controls, camera presets, and lazy-loaded GLB/glTF geometry.',
			latestProductsTitle: 'Latest Catalog Releases',
			latestProductsSubtitle: 'Select any piece to inspect multi-angle photography, 3D GLB geometry, or test Virtual Try-On.',
			categoriesTitle: 'Curated Departments',
			categories: {
				all: 'All',
				men: 'Men',
				women: 'Women',
				kids: 'Kids',
				accessories: 'Accessories'
			},
			howItWorksTitle: 'How the Platform Works',
			steps: [
				{
					num: '01',
					title: 'Create Your Isolated Storefront',
					desc: 'Each merchant brand operates inside an isolated tenant boundary prepared for Cloudflare D1 records and R2 media buckets.'
				},
				{
					num: '02',
					title: 'Upload Multi-Angle Photography & GLB',
					desc: 'Capture Front, Back, Side, and Detail views with drag-and-drop validation, or attach a GLB/glTF garment mesh.'
				},
				{
					num: '03',
					title: 'Analyze Readiness & Connect AI',
					desc: 'Run deterministic readiness checks in AI Fashion Studio before connecting your external 3D reconstruction or Virtual Try-On API.'
				}
			],
			merchantCtaTitle: 'Bring your fashion label into 3D.',
			merchantCtaDesc: 'Provision a multi-tenant merchant workspace, add products with real image validation, and test GLB inspection immediately.',
			merchantCtaButton: 'Open Merchant Dashboard'
		},
		dashboard: {
			title: 'Merchant Dashboard',
			subtitle: 'Illustrative store analytics and catalog management for the active tenant.',
			demoNotice: 'Displayed revenue, order, and try-on metrics are illustrative demo figures for Phase 1 evaluation.',
			kpis: {
				products: 'Catalog Products',
				orders: 'Orders (Demo)',
				sales: 'Gross Sales (Demo)',
				tryOns: 'Try-On Sessions (Demo)'
			},
			mostViewed: 'Most Viewed Garments',
			manageProducts: 'Product Catalog & 3D Assets',
			addProductBtn: 'Add New Product',
			table: {
				product: 'Product',
				category: 'Category',
				price: 'Price',
				stock: 'Stock',
				media: 'Media & 3D',
				views: 'Views',
				actions: 'Actions'
			},
			confirmDeleteTitle: 'Delete Product?',
			confirmDeleteMessage: 'This removes the product and its uploaded preview assets from the current store workspace. This action cannot be undone.',
			emptyProducts: 'No products in this store yet.',
			emptyProductsAction: 'Add First Garment'
		},
		productForm: {
			createTitle: 'Add New Garment',
			editTitle: 'Edit Garment',
			subtitle: 'Drafts are automatically saved per store workspace while you navigate.',
			resetDraft: 'Reset Draft',
			basicInfo: 'Product Details',
			nameEn: 'Product Name (English)',
			nameAr: 'Product Name (Arabic)',
			descEn: 'Description (English)',
			descAr: 'Description (Arabic)',
			pricingInventory: 'Pricing & Inventory',
			price: 'Regular Price ($)',
			discountPrice: 'Discount Price ($)',
			category: 'Department',
			stock: 'Available Stock',
			sizes: 'Available Sizes',
			colors: 'Colorways',
			addColorName: 'Color name',
			addColorBtn: 'Add Color',
			experienceType: 'Target Experience',
			imagesSection: 'Multi-Angle Garment Images',
			imagesRule: 'Supported: JPG, PNG, WEBP up to 8 MB each. Assign Front, Back, Side, and Detail angles.',
			dropzoneTitle: 'Drag and drop garment photos here, or browse files',
			dropzoneAngle: 'Assign Upload Angle',
			setPrimary: 'Set Primary',
			primaryLabel: 'Primary Cover',
			removeImage: 'Remove',
			model3dSection: '3D Garment Mesh (GLB / glTF)',
			model3dDesc: 'Optional: attach a .glb or .gltf asset to enable the real-time Three.js 3D Viewer.',
			uploadGlb: 'Upload GLB / glTF File',
			submitCreate: 'Save Product to Store',
			submitUpdate: 'Update Product',
			angles: {
				front: 'Front View',
				back: 'Back View',
				side: 'Side View',
				detail: 'Detail View'
			}
		},
		studio: {
			title: 'AI Fashion Studio',
			subtitle: 'Prepare garment photography, verify readiness criteria, and stage products before connecting an external AI pipeline.',
			steps: [
				'1. Garment Images',
				'2. Readiness Analysis',
				'3. Experience Mode',
				'4. Review Metadata',
				'5. Pipeline Preparation',
				'6. Pre-Publish Review'
			],
			offlineNoticeTitle: 'External AI Generation Pipeline Not Connected',
			offlineNoticeBody:
				'Phase 1 intentionally avoids fake AI generation. When TRYON_API_URL / 3D reconstruction endpoints are not configured on the server, the studio prepares and validates your assets honestly without fabricating synthetic outputs.',
			selectProduct: 'Load Existing Product or Upload New Images',
			customDraftOption: 'New Studio Upload Session',
			readinessTitle: 'Deterministic Image Readiness Analysis',
			experienceChoiceTitle: 'Choose Target Experience',
			expTryOn: 'AI Virtual Try-On',
			expTryOnDesc: 'Requires crisp Front View garment photo on a clean background.',
			exp3D: '3D Product Viewer',
			exp3DDesc: 'Uses attached GLB/glTF mesh or prepares 4-angle reference views for 3D reconstruction.',
			prepareBtn: 'Prepare Product & Check Server Pipeline',
			publishBtn: 'Save to Merchant Catalog'
		},
		viewer: {
			title: '3D Fashion Viewer',
			subtitle: 'Real-time Three.js WebGL inspection for GLB and glTF garments.',
			selectGarment: 'Select Catalog Garment',
			uploadLocalGlb: 'Load Local .glb / .gltf',
			presets: {
				front: 'Front',
				side: 'Side',
				back: 'Back',
				detail: 'Detail',
				reset: 'Reset View'
			},
			autoRotate: 'Auto-Orbit',
			fullscreen: 'Fullscreen',
			exitFullscreen: 'Exit Fullscreen',
			loadingModel: 'Loading 3D GLB mesh...',
			noModelTitle: 'No 3D Model Attached to This Product',
			noModelDesc:
				'This product only has 2D photography so far. Upload a valid .glb or .gltf garment file in Product Management or test one directly using the button below.',
			loadDemoGlb: 'Test With Sample Trench GLB',
			controlsHint: 'Drag to orbit · Scroll or pinch to zoom · Right-drag to pan'
		},
		tryOn: {
			title: 'Virtual Try-On',
			subtitle: 'Server-routed garment fitting interface ready for external VTON AI providers.',
			uploadPhotoTitle: '1. Upload Reference Photo',
			useSampleModel: 'Use Studio Reference Model',
			photoRequirementsTitle: 'Photo Requirements',
			requirements: [
				'Standing straight facing the camera in even lighting',
				'Fitted base layers without bulky outerwear',
				'Supported formats: JPG, PNG, WEBP (max 8 MB)',
				'Full upper torso clearly visible with unobstructed arms'
			],
			consentLabel: 'I confirm permission to process this photo via the configured server-side Virtual Try-On provider. Customer photos are never uploaded externally without explicit consent.',
			selectProductTitle: '2. Select Garment to Try On',
			tryItOnBtn: 'Try It On',
			statusTitle: '3. Processing & Result',
			states: {
				idle: 'Ready — select a garment, upload a photo, and grant consent to submit.',
				uploading: 'Validating and sending request to server endpoint...',
				processing: 'Processing virtual try-on request...',
				succeeded: 'Virtual Try-On Complete',
				failed: 'Virtual Try-On Request Failed',
				provider_offline: 'AI Try-On Provider Not Connected'
			},
			offlineExplanation:
				'The server route /api/tryon verified that no external TRYON_API_URL / TRYON_API_KEY is configured in this environment. No fabricated try-on image is displayed. Configure server environment secrets in Cloudflare Pages or .env to enable live inference.'
		}
	},
	ar: {
		brand: 'FASHIONVERSE 3D',
		slogan: 'جرّبها قبل أن تشتريها.',
		nav: {
			home: 'المتجر',
			dashboard: 'لوحة البائع',
			addProduct: 'إضافة منتج',
			studio: 'استوديو AI',
			viewer: 'العارض ثلاثي الأبعاد',
			tryOn: 'التجربة الافتراضية'
		},
		common: {
			demoBadge: 'بيانات عرض تجريبية',
			tenantLabel: 'المتجر النشط',
			switchStore: 'تبديل المتجر',
			createStore: 'إنشاء متجر',
			save: 'حفظ',
			cancel: 'إلغاء',
			delete: 'حذف',
			edit: 'تعديل',
			view3d: 'معاينة 3D',
			tryOnAction: 'جرّب القطعة',
			published: 'منشور',
			draft: 'مسودة',
			readyForApi: 'بانتظار ربط AI',
			inStock: 'متوفر',
			outOfStock: 'نفد المخزون',
			close: 'إغلاق',
			confirm: 'تأكيد',
			currency: 'USD',
			required: 'مطلوب',
			optional: 'اختياري',
			languageToggle: 'English'
		},
		home: {
			eyebrow: 'منصة أزياء ثلاثية الأبعاد متعددة المتاجر',
			heroTitle: 'تجارة أزياء مكانية للعلامات التجارية الحديثة.',
			heroSubtitle:
				'ارفع صور الملابس من أربع زوايا، استعرض مجسمات GLB ثلاثية الأبعاد في الوقت الفعلي، وجهّز منتجاتك لتجربة القياس الافتراضي بالذكاء الاصطناعي.',
			primaryCta: 'فتح لوحة تحكم البائع',
			secondaryCta: 'تشغيل عارض 3D',
			tryOnSectionTitle: 'بنية التجربة الافتراضية للملابس',
			tryOnSectionDesc:
				'تدفق محمي بموافقة المستخدم يوجّه الطلبات عبر خوادم Cloudflare Workers دون كشف أي مفاتيح API في الواجهة الأمامية.',
			viewerSectionTitle: 'عارض أزياء ثلاثي الأبعاد تفاعلي',
			viewerSectionDesc:
				'مبني بمحرك Three.js مع إضاءة استوديو احترافية، تحكم باللمس والماوس، زوايا كاميرا جاهزة، وتحميل عند الحاجة لملفات GLB وglTF.',
			latestProductsTitle: 'أحدث المنتجات',
			latestProductsSubtitle: 'اختر أي قطعة لاستعراض الصور المتعددة، المجسم ثلاثي الأبعاد، أو تجربة القياس الافتراضي.',
			categoriesTitle: 'التصنيفات',
			categories: {
				all: 'الكل',
				men: 'رجالي',
				women: 'نسائي',
				kids: 'أطفال',
				accessories: 'إكسسوارات'
			},
			howItWorksTitle: 'كيف تعمل المنصة',
			steps: [
				{
					num: '01',
					title: 'أنشئ متجرك المعزول',
					desc: 'يعمل كل متجر ضمن نطاق بيانات معزول (Tenant Isolation) ومهيأ لقواعد Cloudflare D1 وتخزين R2.'
				},
				{
					num: '02',
					title: 'ارفع الصور المتعددة أو ملف GLB',
					desc: 'أضف زوايا الأمام والخلف والجانب والتفاصيل مع السحب والإفلات والتحقق من الصيغة والحجم، أو أرفق مجسم GLB.'
				},
				{
					num: '03',
					title: 'افحص الجاهزية واربط مزود AI',
					desc: 'تحقق من جاهزية الصور في AI Fashion Studio قبل ربط واجهات توليد المجسمات أو التجربة الافتراضية الخارجية.'
				}
			],
			merchantCtaTitle: 'انقل متجر الأزياء الخاص بك إلى البعد الثالث.',
			merchantCtaDesc: 'أنشئ مساحة متجر جديدة، أضف منتجاتك برفع صور حقيقي، واختبر عارض GLB مباشرة.',
			merchantCtaButton: 'ابدأ في لوحة البائع'
		},
		dashboard: {
			title: 'لوحة تحكم البائع',
			subtitle: 'نظرة عامة وإحصائيات عرض تجريبية وإدارة المنتجات للمتجر النشط.',
			demoNotice: 'أرقام المبيعات والطلبات وتجارب Virtual Try-On المعروضة هنا بيانات تجريبية واضحة للعرض فقط.',
			kpis: {
				products: 'إجمالي المنتجات',
				orders: 'الطلبات (تجريبي)',
				sales: 'المبيعات (تجريبي)',
				tryOns: 'تجارب القياس (تجريبي)'
			},
			mostViewed: 'المنتجات الأكثر مشاهدة',
			manageProducts: 'إدارة المنتجات والمجسمات',
			addProductBtn: 'إضافة منتج جديد',
			table: {
				product: 'المنتج',
				category: 'التصنيف',
				price: 'السعر',
				stock: 'المخزون',
				media: 'الصور و 3D',
				views: 'المشاهدات',
				actions: 'إجراءات'
			},
			confirmDeleteTitle: 'تأكيد حذف المنتج',
			confirmDeleteMessage: 'سيؤدي هذا إلى حذف المنتج وصوره من مساحة المتجر الحالية. لا يمكن التراجع عن هذه العملية.',
			emptyProducts: 'لا توجد منتجات في هذا المتجر بعد.',
			emptyProductsAction: 'أضف أول منتج'
		},
		productForm: {
			createTitle: 'إضافة منتج جديد',
			editTitle: 'تعديل بيانات المنتج',
			subtitle: 'يتم حفظ مسودة النموذج تلقائيًا لكل متجر أثناء التنقل.',
			resetDraft: 'مسح المسودة',
			basicInfo: 'البيانات الأساسية',
			nameEn: 'اسم المنتج (بالإنجليزية)',
			nameAr: 'اسم المنتج (بالعربية)',
			descEn: 'وصف المنتج (بالإنجليزية)',
			descAr: 'وصف المنتج (بالعربية)',
			pricingInventory: 'التسعير والمخزون',
			price: 'السعر الأساسي ($)',
			discountPrice: 'السعر بعد الخصم ($)',
			category: 'التصنيف',
			stock: 'الكمية بالمخزون',
			sizes: 'المقاسات المتوفرة',
			colors: 'الألوان',
			addColorName: 'اسم اللون',
			addColorBtn: 'إضافة لون',
			experienceType: 'نوع التجربة المطلوبة',
			imagesSection: 'صور المنتج متعددة الزوايا',
			imagesRule: 'الصيغ المدعومة: JPG و PNG و WEBP بحد أقصى 8 ميجابايت. حدد زوايا الأمام والخلف والجانب والتفاصيل.',
			dropzoneTitle: 'اسحب صور الملابس وأفلتها هنا، أو اضغط للاختيار',
			dropzoneAngle: 'زاوية الصورة المرفوعة',
			setPrimary: 'تعيين كصورة رئيسية',
			primaryLabel: 'الصورة الرئيسية',
			removeImage: 'حذف',
			model3dSection: 'مجسم ثلاثي الأبعاد (GLB / glTF)',
			model3dDesc: 'اختياري: أرفق ملف .glb أو .gltf لتشغيل العارض ثلاثي الأبعاد فورًا.',
			uploadGlb: 'رفع ملف GLB / glTF',
			submitCreate: 'حفظ المنتج في المتجر',
			submitUpdate: 'تحديث المنتج',
			angles: {
				front: 'الواجهة الأمامية (Front)',
				back: 'الواجهة الخلفية (Back)',
				side: 'الزاوية الجانبية (Side)',
				detail: 'تفاصيل القماش (Detail)'
			}
		},
		studio: {
			title: 'AI Fashion Studio',
			subtitle: 'إعداد صور الملابس، تحليل جاهزيتها فعليًا، وتجهيز المنتج قبل النشر أو الربط مع API خارجي.',
			steps: [
				'1. رفع الصور',
				'2. تحليل الجاهزية',
				'3. نوع التجربة',
				'4. مراجعة البيانات',
				'5. تجهيز المنتج',
				'6. المراجعة قبل النشر'
			],
			offlineNoticeTitle: 'خدمة التوليد بالذكاء الاصطناعي غير متصلة حاليًا',
			offlineNoticeBody:
				'تلتزم المرحلة الأولى بعدم عرض نتائج ذكاء اصطناعي وهمية. عند عدم ربط TRYON_API_URL أو خدمة إعادة البناء 3D على الخادم، يقوم الاستوديو بتحليل الجاهزية وحفظ بيانات المنتج بوضوح دون توليد مزيف.',
			selectProduct: 'اختر منتجًا حاليًا أو ابدأ رفعًا جديدًا',
			customDraftOption: 'جلسة تجهيز جديدة',
			readinessTitle: 'تحليل جاهزية الصور الفعلي',
			experienceChoiceTitle: 'اختيار نوع التجربة',
			expTryOn: 'تجربة قياس افتراضي (AI Virtual Try-On)',
			expTryOnDesc: 'تعتمد على وضوح صورة الواجهة الأمامية وجودة الإضاءة.',
			exp3D: 'عارض منتج ثلاثي الأبعاد (3D Product Viewer)',
			exp3DDesc: 'يستخدم ملف GLB/glTF مرفق أو يجهز الزوايا الأربع لمرحلة التحويل ثلاثي الأبعاد.',
			prepareBtn: 'تجهيز المنتج وفحص اتصال الخادم',
			publishBtn: 'اعتماد ونشر في المتجر'
		},
		viewer: {
			title: 'العارض ثلاثي الأبعاد',
			subtitle: 'معاينة حقيقية لملفات GLB و glTF باستخدام محرك Three.js.',
			selectGarment: 'اختر منتجًا للمعاينة',
			uploadLocalGlb: 'تحميل ملف .glb / .gltf محلي',
			presets: {
				front: 'أمامي',
				side: 'جانبي',
				back: 'خلفي',
				detail: 'تفاصيل',
				reset: 'إعادة ضبط'
			},
			autoRotate: 'دوران تلقائي',
			fullscreen: 'ملء الشاشة',
			exitFullscreen: 'إنهاء ملء الشاشة',
			loadingModel: 'جاري تحميل المجسم ثلاثي الأبعاد...',
			noModelTitle: 'لا يوجد مجسم ثلاثي الأبعاد مرفق لهذا المنتج',
			noModelDesc:
				'يحتوي هذا المنتج حاليًا على صور ثنائية الأبعاد فقط. يمكنك إرفاق ملف .glb أو .gltf من صفحة تعديل المنتج أو تجربة ملف GLB عيّنة أدناه.',
			loadDemoGlb: 'معاينة مجسم المعطف العيّنة (GLB)',
			controlsHint: 'اسحب للدوران · مرر للتكبير والتصغير · اسحب بالزر الأيمن للتحريك'
		},
		tryOn: {
			title: 'التجربة الافتراضية للملابس',
			subtitle: 'واجهة جاهزة للتكامل مع مزود Virtual Try-On AI عبر الخادم.',
			uploadPhotoTitle: '1. رفع صورة المستخدم',
			useSampleModel: 'استخدام صورة العارض القياسية',
			photoRequirementsTitle: 'متطلبات الصورة',
			requirements: [
				'وقوف مستقيم أمام الكاميرا بإضاءة متوازنة',
				'ملابس أساسية ملائمة للجسم دون طبقات سميكة',
				'الصيغ المدعومة: JPG و PNG و WEBP (بحد أقصى 8 ميجابايت)',
				'وضوح منطقة الجذع والأكتاف دون عوائق'
			],
			consentLabel: 'أؤكد الموافقة الصريحة على إرسال هذه الصورة إلى مزود خدمة التجربة الافتراضية عند ربطه بالخادم. لن يتم رفع صور العملاء لخدمات خارجية دون موافقة واضحة.',
			selectProductTitle: '2. اختيار المنتج للتجربة',
			tryItOnBtn: 'Try It On — ابدأ التجربة',
			statusTitle: '3. حالة المعالجة والنتيجة',
			states: {
				idle: 'جاهز — اختر المنتج وارفع الصورة ووافق على الإرسال.',
				uploading: 'جاري التحقق من البيانات وإرسال الطلب للخادم...',
				processing: 'جاري معالجة طلب التجربة الافتراضية...',
				succeeded: 'تمت التجربة الافتراضية بنجاح',
				failed: 'فشل طلب التجربة الافتراضية',
				provider_offline: 'خدمة AI Try-On غير متصلة'
			},
			offlineExplanation:
				'تحقق خادم /api/tryon من عدم وجود متغيرات TRYON_API_URL و TRYON_API_KEY مفعّلة في البيئة الحالية، لذلك لم يتم عرض أي نتيجة مزيفة. أضف مفاتيح مزود الخدمة في إعدادات Cloudflare Pages أو ملف .env لتفعيل التوليد الحقيقي.'
		}
	}
} as const;

export function getCopy(locale: Locale) {
	return translations[locale];
}
