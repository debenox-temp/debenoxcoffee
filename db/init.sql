-- ============================================================================
-- Debenox Coffee — PostgreSQL schema + seed
-- Single source of truth for the storefront. Mounted into the Postgres
-- container via docker-entrypoint-initdb.d
-- (runs automatically on first boot) or applied manually with:
--   psql "$DATABASE_URL" -f db/init.sql
-- ============================================================================

-- ----------------------------------------------------------------------------
-- Products
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS products (
    item_code     TEXT PRIMARY KEY,
    name          TEXT NOT NULL,
    item_group    TEXT NOT NULL,
    description   TEXT,
    image         TEXT,
    thumbnail     TEXT,
    route         TEXT,
    price_rate    NUMERIC(14,2) NOT NULL,
    currency      TEXT NOT NULL DEFAULT 'UGX',
    price_list    TEXT,
    stock_qty     NUMERIC(14,2) NOT NULL DEFAULT 0,
    reserved_qty  NUMERIC(14,2) NOT NULL DEFAULT 0,
    reorder_level NUMERIC(14,2) NOT NULL DEFAULT 0,
    warehouse     TEXT NOT NULL DEFAULT 'Stores - DC',
    stock_uom     TEXT,
    is_stock_item BOOLEAN NOT NULL DEFAULT TRUE,
    is_active     BOOLEAN NOT NULL DEFAULT TRUE,
    images        JSONB NOT NULL DEFAULT '[]'::jsonb,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ----------------------------------------------------------------------------
-- Customers (identity subject -> customer record)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS customers (
    id             TEXT PRIMARY KEY,           -- identity subject (session.sub)
    customer       TEXT UNIQUE NOT NULL,       -- customer code
    customer_name  TEXT NOT NULL,
    customer_group TEXT,
    mobile_no      TEXT,
    email          TEXT,
    address        JSONB,
    created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ----------------------------------------------------------------------------
-- Orders + items
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS orders (
    name                    TEXT PRIMARY KEY,
    customer                TEXT NOT NULL REFERENCES customers(id),
    transaction_date        DATE,
    delivery_date           DATE,
    grand_total             NUMERIC(14,2) NOT NULL,
    currency                TEXT NOT NULL DEFAULT 'UGX',
    status                  TEXT NOT NULL DEFAULT 'Draft',
    payment_status          TEXT NOT NULL DEFAULT 'Pending',
    fulfilment_method       TEXT,
    fulfilment_status       TEXT,
    contact_phone           TEXT,
    delivery_address_line   TEXT,
    district                TEXT,
    city_town               TEXT,
    delivery_instructions   TEXT,
    collection_location     TEXT,
    collection_instructions TEXT,
    created_at              TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS order_items (
    id         BIGSERIAL PRIMARY KEY,
    order_name TEXT NOT NULL REFERENCES orders(name) ON DELETE CASCADE,
    item_code  TEXT NOT NULL,
    item_name  TEXT NOT NULL,
    qty        NUMERIC(14,2) NOT NULL,
    rate       NUMERIC(14,2) NOT NULL,
    amount     NUMERIC(14,2) NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_order_items_order ON order_items(order_name);

-- ----------------------------------------------------------------------------
-- Transactions (payments) + receipts
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS transactions (
    name                      TEXT PRIMARY KEY,
    merchant_reference        TEXT,
    sales_order               TEXT REFERENCES orders(name) ON DELETE SET NULL,
    customer                  TEXT REFERENCES customers(id),
    amount                    NUMERIC(14,2) NOT NULL,
    currency                  TEXT NOT NULL DEFAULT 'UGX',
    status                    TEXT NOT NULL,
    payment_method            TEXT,
    pesapal_confirmation_code TEXT,
    order_tracking_id         TEXT,
    created_at                TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_transactions_customer ON transactions(customer);

CREATE TABLE IF NOT EXISTS receipts (
    name              TEXT PRIMARY KEY,
    sales_order       TEXT REFERENCES orders(name) ON DELETE SET NULL,
    customer          TEXT REFERENCES customers(id),
    amount            NUMERIC(14,2) NOT NULL,
    currency          TEXT NOT NULL DEFAULT 'UGX',
    payment_method    TEXT,
    pesapal_reference TEXT,
    payment_date      TIMESTAMPTZ,
    pdf_file          TEXT,
    created_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_receipts_customer ON receipts(customer);

-- ----------------------------------------------------------------------------
-- Key/value settings (e.g. payment destination)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS settings (
    key        TEXT PRIMARY KEY,
    value      JSONB NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ----------------------------------------------------------------------------
-- Sequences for human-friendly order / transaction references
-- ----------------------------------------------------------------------------
CREATE SEQUENCE IF NOT EXISTS order_seq START 3;
CREATE SEQUENCE IF NOT EXISTS transaction_seq START 3;

-- ============================================================================
-- Seed data — Debenox Coffee
-- ============================================================================

INSERT INTO products (item_code, name, item_group, description, route, price_rate, currency, price_list, stock_qty, reserved_qty, reorder_level, warehouse, stock_uom, is_stock_item, is_active, images) VALUES
  ('GREEN-COFFEE-BEANS', 'Green Coffee Beans', 'Coffee',
   'Premium Ugandan green coffee beans, freshly harvested and graded. Sold per kilogram. Ideal for roasters and home roasting enthusiasts.',
   '/products/GREEN-COFFEE-BEANS', 15000, 'UGX', 'Standard Selling', 240, 0, 50, 'Stores - DC', 'Kg', TRUE, TRUE, '[]'),
  ('PLANTAIN', 'Plantain', 'Produce',
   'Fresh, sweet plantain sold per bunch. Sourced directly from Ugandan farmers and delivered at peak ripeness.',
   '/products/PLANTAIN', 5000, 'UGX', 'Standard Selling', 180, 0, 200, 'Stores - DC', 'Nos', TRUE, TRUE, '[]')
ON CONFLICT (item_code) DO NOTHING;

INSERT INTO customers (id, customer, customer_name, customer_group, mobile_no, email, address) VALUES
  ('demo-customer-001', 'CUST-DEMO-001', 'Amina Namuli', 'Individual', '+256 712 345 678', 'amina@example.com',
   '{"address_line1":"12 Kampala Road","city":"Kampala","district":"Kampala","country":"Uganda","phone":"+256 712 345 678"}'),
  ('demo-admin-001', 'CUST-ADMIN', 'Debenox Coffee Admin', 'Individual', '+256 700 000 000', 'admin@debenoxcoffee.com', NULL)
ON CONFLICT (id) DO NOTHING;

INSERT INTO orders (name, customer, transaction_date, delivery_date, grand_total, currency, status, payment_status, fulfilment_method, fulfilment_status, contact_phone, delivery_address_line, district, city_town, collection_location, created_at) VALUES
  ('SO-00001', 'demo-customer-001', '2025-01-01', '2025-01-02', 20000, 'UGX', 'Completed', 'Successful', 'Delivery', 'Delivered', '+256 712 345 678', '12 Kampala Road', 'Kampala', 'Kampala', NULL, '2025-01-01T08:00:00Z'),
  ('SO-00002', 'demo-customer-001', '2025-01-01', '2025-01-03', 5000, 'UGX', 'Completed', 'Successful', 'Collection', 'Collected', '+256 712 345 678', NULL, NULL, NULL, 'Debenox Coffee Kampala Store', '2025-01-01T09:30:00Z')
ON CONFLICT (name) DO NOTHING;

INSERT INTO order_items (order_name, item_code, item_name, qty, rate, amount) VALUES
  ('SO-00001', 'GREEN-COFFEE-BEANS', 'Green Coffee Beans', 1, 15000, 15000),
  ('SO-00001', 'PLANTAIN', 'Plantain', 1, 5000, 5000),
  ('SO-00002', 'PLANTAIN', 'Plantain', 1, 5000, 5000);

INSERT INTO transactions (name, merchant_reference, sales_order, customer, amount, currency, status, payment_method, pesapal_confirmation_code, order_tracking_id, created_at) VALUES
  ('PT-00001', 'SO-00001', 'SO-00001', 'demo-customer-001', 20000, 'UGX', 'Successful', 'MTN Mobile Money', 'CONF-SO-00001', 'track-SO-00001', '2025-01-01T08:05:00Z'),
  ('PT-00002', 'SO-00002', 'SO-00002', 'demo-customer-001', 5000, 'UGX', 'Successful', 'Airtel Money', 'CONF-SO-00002', 'track-SO-00002', '2025-01-01T09:35:00Z')
ON CONFLICT (name) DO NOTHING;

INSERT INTO receipts (name, sales_order, customer, amount, currency, payment_method, pesapal_reference, payment_date, pdf_file) VALUES
  ('RCP-2025-00001', 'SO-00001', 'demo-customer-001', 20000, 'UGX', 'MTN Mobile Money', 'CONF-SO-00001', '2025-01-01T08:06:00Z', NULL),
  ('RCP-2025-00002', 'SO-00002', 'demo-customer-001', 5000, 'UGX', 'Airtel Money', 'CONF-SO-00002', '2025-01-01T09:36:00Z', NULL)
ON CONFLICT (name) DO NOTHING;

INSERT INTO settings (key, value) VALUES
  ('payment_destination', '{"bank_name":"Stanbic Bank Uganda","bank_account_holder":"Debenox Coffee Ltd","bank_account_number":"9030001234567","mobile_money_provider":"MTN Mobile Money","mobile_money_account_name":"Debenox Coffee","mobile_money_phone":"+256 700 000 000","payment_destination_notes":"Manual payment details are provided for reference. Online payments are settled via Pesapal."}'::jsonb),
  ('pesapal_mode', '"Sandbox"'::jsonb)
ON CONFLICT (key) DO NOTHING;
