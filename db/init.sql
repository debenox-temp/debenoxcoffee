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
-- Users (login accounts). Customer accounts link 1:1 to a customers row via
-- customer_id; admin accounts have no customer record.
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS users (
    id             TEXT PRIMARY KEY,
    username       TEXT UNIQUE NOT NULL,
    email          TEXT UNIQUE,
    password_hash  TEXT NOT NULL,              -- scrypt "<salt>:<key>"
    role           TEXT NOT NULL DEFAULT 'customer',   -- 'admin' | 'customer'
    customer_id    TEXT REFERENCES customers(id) ON DELETE SET NULL,
    is_active      BOOLEAN NOT NULL DEFAULT TRUE,
    reset_token    TEXT,
    reset_expires  TIMESTAMPTZ,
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
    subtotal                NUMERIC(14,2) NOT NULL DEFAULT 0,
    vat_rate                NUMERIC(6,2) NOT NULL DEFAULT 18,
    vat_amount              NUMERIC(14,2) NOT NULL DEFAULT 0,
    charges                 NUMERIC(14,2) NOT NULL DEFAULT 0,
    grand_total             NUMERIC(14,2) NOT NULL,
    currency                TEXT NOT NULL DEFAULT 'UGX',
    status                  TEXT NOT NULL DEFAULT 'Draft',
    payment_status          TEXT NOT NULL DEFAULT 'Pending',
    payment_method          TEXT,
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
-- Sequences for human-friendly order / transaction / customer references
-- ----------------------------------------------------------------------------
CREATE SEQUENCE IF NOT EXISTS order_seq START 1;
CREATE SEQUENCE IF NOT EXISTS transaction_seq START 1;
CREATE SEQUENCE IF NOT EXISTS customer_seq START 1;
CREATE SEQUENCE IF NOT EXISTS receipt_seq START 1;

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

-- Initial administrator account. Username: admin / password: admin.
-- Change this password immediately in production.
INSERT INTO users (id, username, email, password_hash, role) VALUES
  ('admin', 'admin', 'admin@debenoxcoffee.com',
   'be25b50cb05d1b880b3c93045eef74eb:19ebb8f60e679a4df3a552bba8261d3a3d434bb5a1418f596408697e6179f9dce0d09796571f4b422d51d15a7b200c8ce0bb85d539adeaa949c4ed5d1ab19912',
   'admin')
ON CONFLICT (id) DO NOTHING;

INSERT INTO settings (key, value) VALUES
  ('payment_destination', '{"bank_name":"Stanbic Bank Uganda","bank_account_holder":"Debenox Coffee Ltd","bank_account_number":"9030001234567","mobile_money_provider":"MTN Mobile Money","mobile_money_account_name":"Debenox Coffee","mobile_money_phone":"+256 700 000 000","payment_destination_notes":"Manual payment details are provided for reference."}'::jsonb),
  ('pesapal_mode', '"Sandbox"'::jsonb),
  ('vat_rate', '18'::jsonb),
  ('delivery_fee', '5000'::jsonb)
ON CONFLICT (key) DO NOTHING;
