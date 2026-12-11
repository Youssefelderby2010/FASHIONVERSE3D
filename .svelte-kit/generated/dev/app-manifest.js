// empty during dev
export const immutable = [];
export const prerendered = [];

export const assets = [
	{"path":"images/hero_fashion_atelier_1796976518160.jpg"},
	{"path":"images/product_knit_hoodie_1796976518676.jpg"},
	{"path":"images/product_obsidian_coat_1796976517851.jpg"},
	{"path":"images/product_silk_blazer_1796976518264.jpg"},
	{"path":"images/product_violet_jacket_1796976518241.jpg"},
	{"path":"images/tryon_model_portrait_1796976518846.jpg"},
	{"path":"models/atelier_knit_hoodie.glb"},
	{"path":"models/midnight_bomber_jacket.glb"},
	{"path":"models/obsidian_trench_coat.glb"}
];

export const routes = [
	{"id":"/","page":true,"endpoint":false},
	{"id":"/api/auth/session","page":false,"endpoint":true},
	{"id":"/api/health","page":false,"endpoint":true},
	{"id":"/api/media","page":false,"endpoint":true},
	{"id":"/api/media/[...key]","page":false,"endpoint":true},
	{"id":"/api/products","page":false,"endpoint":true},
	{"id":"/api/products/[id]","page":false,"endpoint":true},
	{"id":"/api/tryon","page":false,"endpoint":true},
	{"id":"/dashboard","page":true,"endpoint":false},
	{"id":"/products/new","page":true,"endpoint":false},
	{"id":"/products/[id]/edit","page":true,"endpoint":false},
	{"id":"/studio","page":true,"endpoint":false},
	{"id":"/try-on","page":true,"endpoint":false},
	{"id":"/viewer","page":true,"endpoint":false}
];