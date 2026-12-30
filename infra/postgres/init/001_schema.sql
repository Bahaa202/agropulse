-- GeoAgri Pro (Madar) — PostgreSQL 16 Lightweight JSONB / GeoJSON Schema
-- Idempotent initialization script

CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('farmer', 'partner', 'supplier', 'admin')),
  org_name TEXT DEFAULT '',
  locale TEXT NOT NULL DEFAULT 'ar' CHECK (locale IN ('ar', 'en')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS farms (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT UNIQUE,
  owner_id UUID REFERENCES users(id) ON DELETE SET NULL,
  partner_id UUID REFERENCES users(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  name_ar TEXT NOT NULL,
  region TEXT NOT NULL DEFAULT 'Sinai',
  status TEXT NOT NULL CHECK (status IN ('virgin_reclamation', 'active_farm')) DEFAULT 'virgin_reclamation',
  area_feddans NUMERIC(10, 2) NOT NULL CHECK (area_feddans > 0),
  geometry_geojson JSONB NOT NULL,
  center_lat DOUBLE PRECISION NOT NULL,
  center_lng DOUBLE PRECISION NOT NULL,
  planting_date DATE,
  crop_history JSONB NOT NULL DEFAULT '[]'::jsonb,
  target_crop TEXT DEFAULT 'olive',
  irrigation_system TEXT NOT NULL DEFAULT 'drip',
  well_info JSONB NOT NULL DEFAULT '{}'::jsonb,
  latest_telemetry JSONB,
  is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS farm_zones (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  farm_id UUID NOT NULL REFERENCES farms(id) ON DELETE CASCADE,
  code TEXT NOT NULL,
  label TEXT NOT NULL,
  label_ar TEXT NOT NULL,
  zone_type TEXT NOT NULL,
  area_feddans NUMERIC(10, 2) NOT NULL,
  color_hex TEXT NOT NULL,
  geometry_geojson JSONB NOT NULL,
  soil_profile JSONB NOT NULL DEFAULT '{}'::jsonb,
  health_metrics JSONB NOT NULL DEFAULT '{}'::jsonb,
  issues_ar JSONB NOT NULL DEFAULT '[]'::jsonb,
  issues_en JSONB NOT NULL DEFAULT '[]'::jsonb,
  UNIQUE (farm_id, code)
);

CREATE TABLE IF NOT EXISTS field_visits (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  farm_id UUID NOT NULL REFERENCES farms(id) ON DELETE CASCADE,
  agronomist_name TEXT NOT NULL,
  client_name TEXT DEFAULT '',
  visit_date TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  purpose TEXT NOT NULL,
  notes TEXT DEFAULT '',
  recommendations TEXT DEFAULT '',
  next_visit_date TIMESTAMPTZ,
  ndvi_snapshot NUMERIC(5, 3),
  ndmi_snapshot NUMERIC(5, 3),
  status TEXT NOT NULL CHECK (status IN ('scheduled', 'done', 'cancelled')) DEFAULT 'scheduled',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS lab_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  farm_id UUID NOT NULL REFERENCES farms(id) ON DELETE CASCADE,
  report_type TEXT NOT NULL CHECK (report_type IN ('soil', 'water')),
  file_name TEXT NOT NULL,
  mime_type TEXT DEFAULT 'application/json',
  file_size_bytes INTEGER DEFAULT 0,
  lab_name TEXT DEFAULT '',
  sample_date DATE DEFAULT CURRENT_DATE,
  parsed_metrics JSONB NOT NULL DEFAULT '{}'::jsonb,
  notes TEXT DEFAULT '',
  uploaded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS partner_subscriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  partner_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  farm_id UUID NOT NULL REFERENCES farms(id) ON DELETE CASCADE,
  tier TEXT NOT NULL,
  cycle_months INTEGER NOT NULL CHECK (cycle_months IN (4, 6, 12)),
  annual_price_egp NUMERIC(12, 2) NOT NULL,
  reseller_share_pct NUMERIC(5, 4) NOT NULL CHECK (reseller_share_pct BETWEEN 0.15 AND 0.25),
  commission_egp NUMERIC(12, 2) NOT NULL,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'trial', 'renewal_due', 'cancelled')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (partner_id, farm_id)
);

CREATE TABLE IF NOT EXISTS suppliers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  name_ar TEXT NOT NULL,
  region TEXT NOT NULL,
  verified BOOLEAN NOT NULL DEFAULT TRUE,
  commission_rate NUMERIC(5, 4) NOT NULL CHECK (commission_rate BETWEEN 0.03 AND 0.08),
  contact_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS products (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  supplier_id UUID NOT NULL REFERENCES suppliers(id) ON DELETE CASCADE,
  sku TEXT UNIQUE NOT NULL,
  category TEXT NOT NULL,
  name TEXT NOT NULL,
  name_ar TEXT NOT NULL,
  active_ingredient TEXT DEFAULT '',
  unit TEXT NOT NULL,
  market_price_egp NUMERIC(12, 2) NOT NULL,
  partner_price_egp NUMERIC(12, 2) NOT NULL,
  stock_qty INTEGER NOT NULL DEFAULT 100,
  tags JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS marketplace_orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_code TEXT UNIQUE NOT NULL,
  farm_id UUID REFERENCES farms(id) ON DELETE SET NULL,
  user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  supplier_id UUID REFERENCES suppliers(id) ON DELETE SET NULL,
  items_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  subtotal_egp NUMERIC(12, 2) NOT NULL,
  market_total_egp NUMERIC(12, 2) NOT NULL,
  savings_egp NUMERIC(12, 2) NOT NULL,
  commission_rate NUMERIC(5, 4) NOT NULL,
  commission_egp NUMERIC(12, 2) NOT NULL,
  delivery_address TEXT NOT NULL,
  delivery_notes TEXT DEFAULT '',
  status TEXT NOT NULL DEFAULT 'requested' CHECK (status IN ('requested', 'confirmed', 'dispatched', 'delivered', 'cancelled')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS ai_chat_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  farm_id UUID REFERENCES farms(id) ON DELETE SET NULL,
  user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  question TEXT NOT NULL,
  answer TEXT NOT NULL,
  mode TEXT NOT NULL,
  confidence_badge TEXT NOT NULL,
  sources_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_farms_owner ON farms(owner_id);
CREATE INDEX IF NOT EXISTS idx_farms_partner ON farms(partner_id);
CREATE INDEX IF NOT EXISTS idx_zones_farm ON farm_zones(farm_id);
CREATE INDEX IF NOT EXISTS idx_visits_farm ON field_visits(farm_id);
CREATE INDEX IF NOT EXISTS idx_lab_farm ON lab_reports(farm_id);
CREATE INDEX IF NOT EXISTS idx_products_category ON products(category);
CREATE INDEX IF NOT EXISTS idx_orders_supplier ON marketplace_orders(supplier_id);
