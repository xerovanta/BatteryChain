-- BatteryChain v2 — Database Migrations
-- Run this file against your PostgreSQL database:
--   psql -U postgres -d batterychain_v2 -f 001_init.sql

-- ─────────────────────────────────────────────────────────────
--  Extensions
-- ─────────────────────────────────────────────────────────────
CREATE EXTENSION IF NOT EXISTS "pgcrypto";
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ─────────────────────────────────────────────────────────────
--  Users
-- ─────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS users (
    id                  UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name                VARCHAR(255) NOT NULL,
    email               VARCHAR(255) UNIQUE NOT NULL,
    password_hash       VARCHAR(255) NOT NULL,
    role                VARCHAR(20)  NOT NULL CHECK (role IN ('admin', 'manufacturer', 'distributor', 'dealer')),
    status              VARCHAR(20)  NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
    wallet_address      VARCHAR(42),
    encrypted_private_key TEXT,
    organization_name   VARCHAR(255),
    phone               VARCHAR(20),
    created_at          TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_users_email   ON users(email);
CREATE INDEX IF NOT EXISTS idx_users_role    ON users(role);
CREATE INDEX IF NOT EXISTS idx_users_status  ON users(status);
CREATE INDEX IF NOT EXISTS idx_users_wallet  ON users(wallet_address);

-- ─────────────────────────────────────────────────────────────
--  Battery Cache (synced from blockchain events)
-- ─────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS batteries_cache (
    serial_number       VARCHAR(100) PRIMARY KEY,
    model               VARCHAR(255),
    manufacturer_name   VARCHAR(255),
    manufacture_date    BIGINT,
    current_stage       VARCHAR(30)  NOT NULL DEFAULT 'manufactured',
    current_owner_id    UUID         REFERENCES users(id) ON DELETE SET NULL,
    warranty_active     BOOLEAN      NOT NULL DEFAULT FALSE,
    warranty_expiry     TIMESTAMPTZ,
    warranty_days       INTEGER,
    blockchain_tx_hash  VARCHAR(66),
    last_synced_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    created_at          TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_batteries_stage  ON batteries_cache(current_stage);
CREATE INDEX IF NOT EXISTS idx_batteries_owner  ON batteries_cache(current_owner_id);

-- ─────────────────────────────────────────────────────────────
--  Transfer Events (synced from blockchain)
-- ─────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS transfer_events (
    id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    serial_number   VARCHAR(100) NOT NULL,
    from_user_id    UUID         REFERENCES users(id) ON DELETE SET NULL,
    to_user_id      UUID         REFERENCES users(id) ON DELETE SET NULL,
    from_wallet     VARCHAR(42),
    to_wallet       VARCHAR(42),
    stage           VARCHAR(30),
    tx_hash         VARCHAR(66)  NOT NULL,
    block_number    BIGINT,
    event_timestamp TIMESTAMPTZ,
    notes           TEXT,
    created_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_transfer_serial ON transfer_events(serial_number);
CREATE INDEX IF NOT EXISTS idx_transfer_tx     ON transfer_events(tx_hash);

-- ─────────────────────────────────────────────────────────────
--  Customer Sales
-- ─────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS customer_sales (
    id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    serial_number   VARCHAR(100) NOT NULL UNIQUE,
    customer_name   VARCHAR(255) NOT NULL,
    customer_phone  VARCHAR(20),
    sale_date       TIMESTAMPTZ  NOT NULL,
    warranty_expiry TIMESTAMPTZ,
    qr_code_url     TEXT,
    dealer_id       UUID         REFERENCES users(id) ON DELETE SET NULL,
    tx_hash         VARCHAR(66),
    created_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_sales_serial  ON customer_sales(serial_number);
CREATE INDEX IF NOT EXISTS idx_sales_dealer  ON customer_sales(dealer_id);

-- ─────────────────────────────────────────────────────────────
--  Verification Logs
-- ─────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS verification_logs (
    id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    serial_number   VARCHAR(100) NOT NULL,
    scanned_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    ip_address      VARCHAR(45),
    user_agent      VARCHAR(255),
    result          VARCHAR(10)  NOT NULL CHECK (result IN ('genuine', 'fake'))
);

CREATE INDEX IF NOT EXISTS idx_vlog_serial ON verification_logs(serial_number);
CREATE INDEX IF NOT EXISTS idx_vlog_time   ON verification_logs(scanned_at);

-- ─────────────────────────────────────────────────────────────
--  Refresh Tokens
-- ─────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS refresh_tokens (
    id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id     UUID        NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token_hash  VARCHAR(255) NOT NULL,
    expires_at  TIMESTAMPTZ  NOT NULL,
    created_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_rtoken_user ON refresh_tokens(user_id);

-- ─────────────────────────────────────────────────────────────
--  Updated_at trigger function
-- ─────────────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION trigger_set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE TRIGGER set_users_updated_at
    BEFORE UPDATE ON users
    FOR EACH ROW
    EXECUTE FUNCTION trigger_set_updated_at();

-- ─────────────────────────────────────────────────────────────
--  Seed admin user (password: Admin@123)
-- ─────────────────────────────────────────────────────────────
INSERT INTO users (name, email, password_hash, role, status, organization_name)
VALUES (
    'System Admin',
    'admin@batterychain.com',
    '$2b$12$LQv3c1yqBWVHxkd0LHAkCOYz6ThtpuB7c8BLGfC3K4W3bC9rQ5M2e',
    'admin',
    'approved',
    'BatteryChain v2'
)
ON CONFLICT (email) DO NOTHING;
