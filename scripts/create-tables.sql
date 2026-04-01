CREATE SCHEMA IF NOT EXISTS i2oretail_dev;

CREATE TABLE IF NOT EXISTS i2oretail_dev.am_violations (
  id SERIAL PRIMARY KEY,
  org_id TEXT,
  org_name TEXT NOT NULL,
  platform TEXT,
  region TEXT,
  period TEXT,
  suspect_product_code VARCHAR(64) NOT NULL,
  suspect_title TEXT,
  suspect_brand TEXT,
  suspect_all_images TEXT,
  suspect_bullet_points TEXT,
  suspect_a_plus TEXT,
  suspect_description TEXT,
  suspect_category TEXT,
  suspect_rating TEXT,
  suspect_review_count TEXT,
  suspect_url TEXT,
  reseller_url TEXT,
  product_code VARCHAR(64),
  suspect_reseller_name TEXT,
  lost_sales TEXT,
  master_title TEXT,
  master_brand TEXT,
  master_all_images TEXT,
  master_bullet_points TEXT,
  master_a_plus TEXT,
  master_description TEXT,
  master_category TEXT,
  master_rating TEXT,
  master_review_count TEXT,
  master_type TEXT,
  violation_type TEXT,
  pc_category TEXT,
  pc_brand TEXT,
  rt_team_status TEXT,
  rt_team_member TEXT,
  comment TEXT,
  product_status VARCHAR(32),
  product_status_date DATE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_am_violations_org_name ON i2oretail_dev.am_violations (org_name);
CREATE INDEX IF NOT EXISTS idx_am_violations_suspect_product_code ON i2oretail_dev.am_violations (suspect_product_code);
CREATE INDEX IF NOT EXISTS idx_am_violations_product_code ON i2oretail_dev.am_violations (product_code);
CREATE INDEX IF NOT EXISTS idx_am_violations_platform_region ON i2oretail_dev.am_violations (platform, region);

CREATE TABLE IF NOT EXISTS i2oretail_dev.legacy_violations (
  id SERIAL PRIMARY KEY,
  org_name TEXT NOT NULL,
  suspect_product_code VARCHAR(64) NOT NULL,
  suspect_image TEXT,
  suspect_url TEXT,
  suspect_title TEXT,
  suspect_brand TEXT,
  top_5_masters TEXT,
  master_product_code_1 VARCHAR(64),
  master_title_1 TEXT,
  master_brand_1 TEXT,
  master_image_1 TEXT,
  master_product_code_2 VARCHAR(64),
  master_title_2 TEXT,
  master_brand_2 TEXT,
  master_image_2 TEXT,
  master_product_code_3 VARCHAR(64),
  master_title_3 TEXT,
  master_brand_3 TEXT,
  master_image_3 TEXT,
  master_product_code_4 VARCHAR(64),
  master_title_4 TEXT,
  master_brand_4 TEXT,
  master_image_4 TEXT,
  master_product_code_5 VARCHAR(64),
  master_title_5 TEXT,
  master_brand_5 TEXT,
  master_image_5 TEXT
);

CREATE TABLE IF NOT EXISTS i2oretail_dev.keywords (
  id SERIAL PRIMARY KEY,
  keyword TEXT NOT NULL,
  client_name TEXT,
  org_id TEXT,
  org_name TEXT NOT NULL,
  number_of_pages INTEGER,
  region TEXT,
  platform TEXT,
  period TEXT
);

CREATE INDEX IF NOT EXISTS idx_keywords_org_name_platform ON i2oretail_dev.keywords (org_name, platform);

CREATE TABLE IF NOT EXISTS i2oretail_dev.case_data (
  suspect_product_code VARCHAR(64) PRIMARY KEY,
  case_status TEXT,
  case_id TEXT,
  infringement_types TEXT[],
  trademark_number TEXT,
  complaint_verbiage TEXT,
  case_notes TEXT,
  status TEXT,
  violation_types TEXT[],
  master_product_url TEXT
);

CREATE TABLE IF NOT EXISTS i2oretail_dev.user_selections (
  suspect_product_code VARCHAR(64) PRIMARY KEY,
  violation_types TEXT[],
  wrong_master BOOLEAN NOT NULL DEFAULT FALSE,
  master_rank INTEGER,
  action_taken BOOLEAN NOT NULL DEFAULT FALSE,
  custom_master_url TEXT,
  partial_match BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE TABLE IF NOT EXISTS i2oretail_dev.note_history (
  id BIGSERIAL PRIMARY KEY,
  suspect_product_code VARCHAR(64) NOT NULL,
  note TEXT NOT NULL,
  "user" VARCHAR(255),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_note_history_suspect_product_code ON i2oretail_dev.note_history (suspect_product_code);

CREATE TABLE IF NOT EXISTS i2oretail_dev.brand_violation_enforcement_queue (
  id SERIAL PRIMARY KEY,
  suspect_product_code VARCHAR(64) NOT NULL,
  reseller_name TEXT NOT NULL,
  platform TEXT,
  region TEXT,
  product_code VARCHAR(64),
  status VARCHAR(32) NOT NULL DEFAULT 'pending',
  submitted_by TEXT,
  submitted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (suspect_product_code, reseller_name)
);

CREATE TABLE IF NOT EXISTS i2oretail_dev.product_status_history (
  id BIGSERIAL PRIMARY KEY,
  suspect_product_code VARCHAR(64) NOT NULL,
  status VARCHAR(32) NOT NULL,
  observed_date DATE NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (suspect_product_code, observed_date)
);

CREATE INDEX IF NOT EXISTS idx_product_status_history_code_date
  ON i2oretail_dev.product_status_history (suspect_product_code, observed_date DESC);
