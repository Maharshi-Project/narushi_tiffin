-- Milestone 4: delivery, weekly bills, adjustments, payments and the business UPI QR.
-- See docs/DATABASE_DESIGN.md §2 (Billing and payments) and BUSINESS_RULES §7, §10, §11.

CREATE TABLE weekly_bills (
    id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    bill_number  VARCHAR(24) NOT NULL UNIQUE,
    customer_id  UUID        NOT NULL REFERENCES customers (user_id),
    week_start   DATE        NOT NULL CHECK (EXTRACT(ISODOW FROM week_start) = 1),
    status       VARCHAR(10) NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN', 'FINALISED')),
    finalised_at TIMESTAMPTZ,
    finalised_by UUID REFERENCES users (id),
    created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT weekly_bills_one_per_week UNIQUE (customer_id, week_start),
    CONSTRAINT weekly_bills_finalised_at_when_finalised CHECK ((status = 'FINALISED') = (finalised_at IS NOT NULL))
);

CREATE INDEX weekly_bills_week_idx ON weekly_bills (week_start, status);

-- A delivered order joins its customer's bill for the week; cancelling it while the bill is open detaches it again.
ALTER TABLE orders
    ADD COLUMN bill_id      UUID REFERENCES weekly_bills (id),
    ADD COLUMN delivered_at TIMESTAMPTZ,
    ADD COLUMN delivered_by UUID REFERENCES users (id);

CREATE INDEX orders_bill_idx ON orders (bill_id);
CREATE INDEX orders_customer_status_idx ON orders (customer_id, status);

-- Negative amount = credit, positive = charge.
CREATE TABLE bill_adjustments (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    bill_id         UUID           NOT NULL REFERENCES weekly_bills (id),
    amount          NUMERIC(12, 2) NOT NULL CHECK (amount <> 0),
    kind            VARCHAR(16)    NOT NULL CHECK (kind IN ('ORDER_CANCELLED', 'CARRIED_FORWARD', 'MANUAL')),
    reason          VARCHAR(300)   NOT NULL CHECK (length(trim(reason)) > 0),
    order_id        UUID REFERENCES orders (id),
    related_bill_id UUID REFERENCES weekly_bills (id),
    created_by      UUID REFERENCES users (id),
    created_at      TIMESTAMPTZ    NOT NULL DEFAULT now(),
    CONSTRAINT bill_adjustments_order_when_cancelled CHECK ((kind = 'ORDER_CANCELLED') = (order_id IS NOT NULL)),
    CONSTRAINT bill_adjustments_related_when_carried CHECK ((kind = 'CARRIED_FORWARD') = (related_bill_id IS NOT NULL))
);

CREATE INDEX bill_adjustments_bill_idx ON bill_adjustments (bill_id);

-- Recorded by the admin against the customer after checking proof (ADR 0004, ADR 0005). No proof upload.
CREATE TABLE payments (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    customer_id UUID           NOT NULL REFERENCES customers (user_id),
    amount      NUMERIC(12, 2) NOT NULL CHECK (amount > 0),
    method      VARCHAR(4)     NOT NULL CHECK (method IN ('CASH', 'UPI')),
    paid_on     DATE           NOT NULL,
    reference   VARCHAR(100),
    notes       VARCHAR(300),
    recorded_by UUID           NOT NULL REFERENCES users (id),
    created_at  TIMESTAMPTZ    NOT NULL DEFAULT now(),
    updated_at  TIMESTAMPTZ    NOT NULL DEFAULT now()
);

CREATE INDEX payments_customer_idx ON payments (customer_id, paid_on);
CREATE INDEX payments_created_idx ON payments (created_at DESC);

-- How each payment was applied, oldest bill first. A payment's allocations add up to exactly its amount.
CREATE TABLE payment_allocations (
    payment_id UUID           NOT NULL REFERENCES payments (id),
    bill_id    UUID           NOT NULL REFERENCES weekly_bills (id),
    amount     NUMERIC(12, 2) NOT NULL CHECK (amount > 0),
    PRIMARY KEY (payment_id, bill_id)
);

CREATE INDEX payment_allocations_bill_idx ON payment_allocations (bill_id);

-- Uploaded files kept in the database until object storage is chosen with the hosting ADR. The original bytes are
-- stored and served unchanged (the UPI QR must never be re-encoded).
CREATE TABLE stored_files (
    id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    content_type      VARCHAR(40)  NOT NULL,
    original_filename VARCHAR(200) NOT NULL,
    size_bytes        INTEGER      NOT NULL CHECK (size_bytes > 0),
    sha256            VARCHAR(64)  NOT NULL,
    content           BYTEA        NOT NULL,
    created_at        TIMESTAMPTZ  NOT NULL DEFAULT now()
);

-- One row: how customers pay.
CREATE TABLE business_payment_settings (
    id                   SMALLINT PRIMARY KEY DEFAULT 1 CHECK (id = 1),
    upi_id               VARCHAR(100),
    display_name         VARCHAR(100),
    qr_object_key        VARCHAR(100),
    qr_original_filename VARCHAR(200),
    qr_content_type      VARCHAR(40),
    is_enabled           BOOLEAN     NOT NULL DEFAULT FALSE,
    updated_by           UUID REFERENCES users (id),
    created_at           TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at           TIMESTAMPTZ NOT NULL DEFAULT now()
);

INSERT INTO business_payment_settings (id) VALUES (1);
