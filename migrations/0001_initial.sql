-- FASHIONVERSE 3D — Multi-Tenant Cloudflare D1 Schema
-- Every tenant and store resource is strictly scoped by owner_user_id and tenant_id.

CREATE TABLE IF NOT EXISTS tenants (
  id TEXT PRIMARY KEY,
  owner_user_id TEXT NOT NULL,
  owner_email TEXT NOT NULL,
  slug TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  name_ar TEXT NOT NULL,
  city TEXT NOT NULL DEFAULT 'Global',
  city_ar TEXT NOT NULL DEFAULT 'عالمي',
  tagline TEXT,
  plan TEXT NOT NULL DEFAULT 'Atelier',
  currency TEXT NOT NULL DEFAULT 'USD',
  is_demo INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_tenants_owner ON tenants(owner_user_id);

CREATE TABLE IF NOT EXISTS products (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL,
  sku TEXT NOT NULL,
  name TEXT NOT NULL,
  name_ar TEXT,
  description TEXT NOT NULL,
  description_ar TEXT,
  price REAL NOT NULL,
  discount_price REAL,
  category TEXT NOT NULL CHECK (category IN ('men', 'women', 'kids', 'accessories')),
  sizes_json TEXT NOT NULL DEFAULT '[]',
  colors_json TEXT NOT NULL DEFAULT '[]',
  stock INTEGER NOT NULL DEFAULT 0,
  experience_type TEXT NOT NULL DEFAULT '3d_viewer',
  studio_status TEXT NOT NULL DEFAULT 'draft',
  views_count INTEGER NOT NULL DEFAULT 0,
  tryon_count INTEGER NOT NULL DEFAULT 0,
  is_demo_data INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_products_tenant ON products(tenant_id);
CREATE INDEX IF NOT EXISTS idx_products_category ON products(tenant_id, category);

CREATE TABLE IF NOT EXISTS product_images (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL,
  product_id TEXT NOT NULL,
  view_angle TEXT NOT NULL CHECK (view_angle IN ('front', 'back', 'side', 'detail')),
  r2_key TEXT NOT NULL,
  url TEXT NOT NULL,
  file_name TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  size_bytes INTEGER NOT NULL,
  width INTEGER,
  height INTEGER,
  is_primary INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE,
  FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_images_tenant_product ON product_images(tenant_id, product_id);

CREATE TABLE IF NOT EXISTS product_models_3d (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL,
  product_id TEXT NOT NULL,
  r2_key TEXT NOT NULL,
  url TEXT NOT NULL,
  file_name TEXT NOT NULL,
  format TEXT NOT NULL CHECK (format IN ('glb', 'gltf')),
  poly_count INTEGER,
  size_bytes INTEGER NOT NULL,
  ready INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE,
  FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_models_tenant_product ON product_models_3d(tenant_id, product_id);

CREATE TABLE IF NOT EXISTS tryon_jobs (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL,
  product_id TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('idle', 'uploading', 'processing', 'succeeded', 'failed', 'provider_offline')),
  provider TEXT NOT NULL,
  consent_granted INTEGER NOT NULL DEFAULT 0,
  error_message TEXT,
  result_url TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE,
  FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
);
