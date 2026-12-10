-- Milestone 1: users, customers, addresses, delivery areas (pincodes) and refresh tokens.
-- See docs/DATABASE_DESIGN.md §2 and ADR 0006 / ADR 0008.

CREATE TABLE users (
    id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    mobile               VARCHAR(13)  NOT NULL UNIQUE CHECK (mobile ~ '^\+91[6-9][0-9]{9}$'),
    full_name            VARCHAR(120) NOT NULL CHECK (length(trim(full_name)) > 0),
    password_hash        TEXT         NOT NULL,
    role                 VARCHAR(16)  NOT NULL CHECK (role IN ('CUSTOMER', 'ADMIN')),
    must_change_password BOOLEAN      NOT NULL DEFAULT FALSE,
    is_enabled           BOOLEAN      NOT NULL DEFAULT TRUE,
    created_at           TIMESTAMPTZ  NOT NULL DEFAULT now(),
    updated_at           TIMESTAMPTZ  NOT NULL DEFAULT now()
);

CREATE SEQUENCE customer_code_seq START 1;

CREATE TABLE customers (
    user_id         UUID PRIMARY KEY REFERENCES users (id),
    customer_code   VARCHAR(12) NOT NULL UNIQUE
                    DEFAULT 'C' || lpad(nextval('customer_code_seq')::text, 4, '0'),
    approval_status VARCHAR(16) NOT NULL DEFAULT 'PENDING'
                    CHECK (approval_status IN ('PENDING', 'APPROVED', 'REJECTED', 'BLOCKED')),
    approval_note   TEXT,
    decided_by      UUID REFERENCES users (id),
    decided_at      TIMESTAMPTZ,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX customers_approval_status_idx ON customers (approval_status, created_at);

CREATE TABLE delivery_areas (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    pincode         CHAR(6)       NOT NULL UNIQUE CHECK (pincode ~ '^[1-9][0-9]{5}$'),
    name            VARCHAR(80)   NOT NULL,
    location_charge NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (location_charge >= 0),
    is_active       BOOLEAN       NOT NULL DEFAULT TRUE,
    created_at      TIMESTAMPTZ   NOT NULL DEFAULT now(),
    updated_at      TIMESTAMPTZ   NOT NULL DEFAULT now()
);

CREATE TABLE customer_addresses (
    id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    customer_id        UUID         NOT NULL REFERENCES customers (user_id),
    house_number       VARCHAR(60)  NOT NULL,
    building_or_society VARCHAR(120) NOT NULL,
    locality           VARCHAR(120) NOT NULL,
    city_area          VARCHAR(120) NOT NULL,
    pincode            CHAR(6)      NOT NULL CHECK (pincode ~ '^[1-9][0-9]{5}$'),
    is_default         BOOLEAN      NOT NULL DEFAULT FALSE,
    archived_at        TIMESTAMPTZ,
    created_at         TIMESTAMPTZ  NOT NULL DEFAULT now(),
    updated_at         TIMESTAMPTZ  NOT NULL DEFAULT now()
);

CREATE INDEX customer_addresses_customer_idx ON customer_addresses (customer_id);
CREATE UNIQUE INDEX customer_addresses_one_default_idx
    ON customer_addresses (customer_id) WHERE is_default AND archived_at IS NULL;

CREATE TABLE refresh_tokens (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id     UUID        NOT NULL REFERENCES users (id),
    token_hash  CHAR(64)    NOT NULL UNIQUE,
    expires_at  TIMESTAMPTZ NOT NULL,
    revoked_at  TIMESTAMPTZ,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX refresh_tokens_user_idx ON refresh_tokens (user_id) WHERE revoked_at IS NULL;
