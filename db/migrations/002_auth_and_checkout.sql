-- ============================================================================
-- 002 — Login accounts, checkout totals (VAT/charges), payment method.
-- Replaces the demo sign-in identities with real user accounts.
-- ============================================================================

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

ALTER TABLE orders ADD COLUMN IF NOT EXISTS subtotal   NUMERIC(14,2) NOT NULL DEFAULT 0;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS vat_rate   NUMERIC(6,2)  NOT NULL DEFAULT 18;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS vat_amount NUMERIC(14,2) NOT NULL DEFAULT 0;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS charges    NUMERIC(14,2) NOT NULL DEFAULT 0;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS payment_method TEXT;

CREATE SEQUENCE IF NOT EXISTS customer_seq START 1;
CREATE SEQUENCE IF NOT EXISTS receipt_seq START 1;

-- Remove demo identities and their business records (replaced by real users).
DELETE FROM receipts;
DELETE FROM transactions;
DELETE FROM order_items;
DELETE FROM orders;
DELETE FROM customers;

ALTER SEQUENCE order_seq       RESTART WITH 1;
ALTER SEQUENCE transaction_seq RESTART WITH 1;

-- Initial administrator account. Username: admin / password: admin.
INSERT INTO users (id, username, email, password_hash, role) VALUES
  ('admin', 'admin', 'admin@debenoxcoffee.com',
   'be25b50cb05d1b880b3c93045eef74eb:19ebb8f60e679a4df3a552bba8261d3a3d434bb5a1418f596408697e6179f9dce0d09796571f4b422d51d15a7b200c8ce0bb85d539adeaa949c4ed5d1ab19912',
   'admin')
ON CONFLICT (id) DO NOTHING;

INSERT INTO settings (key, value) VALUES
  ('vat_rate', '18'::jsonb),
  ('delivery_fee', '5000'::jsonb)
ON CONFLICT (key) DO NOTHING;
