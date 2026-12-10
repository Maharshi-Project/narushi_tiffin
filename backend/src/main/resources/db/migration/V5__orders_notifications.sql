-- Milestone 3: orders, change requests, status history and in-app notifications.
-- See docs/DATABASE_DESIGN.md §2–§6 and BUSINESS_RULES §4–§9, §12, §13. Billing columns arrive with Milestone 4.

CREATE TABLE orders (
    id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    order_number       VARCHAR(12)    NOT NULL UNIQUE,
    customer_id        UUID           NOT NULL REFERENCES customers (user_id),
    menu_id            UUID           NOT NULL REFERENCES menus (id),
    status             VARCHAR(12)    NOT NULL CHECK (status IN
                       ('PLACED', 'LATE_PLACED', 'CONFIRMED', 'DELIVERED', 'REJECTED', 'CANCELLED', 'EXPIRED')),
    address_id         UUID           NOT NULL REFERENCES customer_addresses (id),
    address_snapshot   JSONB          NOT NULL,
    delivery_pincode   CHAR(6)        NOT NULL,
    delivery_area_name VARCHAR(80)    NOT NULL,
    location_charge    NUMERIC(12, 2) NOT NULL CHECK (location_charge >= 0),
    total_amount       NUMERIC(12, 2) NOT NULL CHECK (total_amount >= 0),
    customer_note      VARCHAR(300),
    idempotency_key    UUID,
    version            INTEGER        NOT NULL DEFAULT 0,
    placed_at          TIMESTAMPTZ    NOT NULL,
    confirmed_at       TIMESTAMPTZ,
    confirmed_by       UUID REFERENCES users (id),
    cancelled_at       TIMESTAMPTZ,
    cancelled_by       UUID REFERENCES users (id),
    cancel_reason      TEXT,
    rejected_at        TIMESTAMPTZ,
    rejected_by        UUID REFERENCES users (id),
    rejection_reason   TEXT,
    created_at         TIMESTAMPTZ    NOT NULL DEFAULT now(),
    updated_at         TIMESTAMPTZ    NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX orders_idempotency_idx ON orders (customer_id, idempotency_key) WHERE idempotency_key IS NOT NULL;
CREATE INDEX orders_customer_idx ON orders (customer_id, created_at DESC);
CREATE INDEX orders_menu_status_idx ON orders (menu_id, status);
CREATE INDEX orders_menu_pincode_idx ON orders (menu_id, delivery_pincode, status);

CREATE TABLE order_tiffins (
    id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id       UUID           NOT NULL REFERENCES orders (id),
    size           VARCHAR(4)     NOT NULL CHECK (size IN ('HALF', 'FULL')),
    quantity       INTEGER        NOT NULL CHECK (quantity > 0),
    standard_price NUMERIC(12, 2) NOT NULL CHECK (standard_price >= 0),
    unit_price     NUMERIC(12, 2) NOT NULL CHECK (unit_price >= 0),
    price_note     VARCHAR(200),
    line_total     NUMERIC(12, 2) NOT NULL CHECK (line_total >= 0),
    sort_order     INTEGER        NOT NULL DEFAULT 0
);

CREATE INDEX order_tiffins_order_idx ON order_tiffins (order_id);

CREATE TABLE order_tiffin_pairs (
    id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    order_tiffin_id   UUID        NOT NULL REFERENCES order_tiffins (id) ON DELETE CASCADE,
    position          INTEGER     NOT NULL CHECK (position IN (1, 2)),
    dish_menu_item_id UUID        NOT NULL REFERENCES menu_items (id),
    base_menu_item_id UUID        NOT NULL REFERENCES menu_items (id),
    dish_name         VARCHAR(80) NOT NULL,
    base_name         VARCHAR(80) NOT NULL,
    base_set_size     INTEGER,
    CONSTRAINT order_tiffin_pairs_position_once UNIQUE (order_tiffin_id, position)
);

CREATE INDEX order_tiffin_pairs_dish_idx ON order_tiffin_pairs (dish_menu_item_id);
CREATE INDEX order_tiffin_pairs_base_idx ON order_tiffin_pairs (base_menu_item_id);

CREATE TABLE order_extras (
    id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id     UUID           NOT NULL REFERENCES orders (id),
    menu_item_id UUID           NOT NULL REFERENCES menu_items (id),
    name         VARCHAR(80)    NOT NULL,
    unit_price   NUMERIC(12, 2) NOT NULL CHECK (unit_price >= 0),
    quantity     INTEGER        NOT NULL CHECK (quantity > 0),
    line_total   NUMERIC(12, 2) NOT NULL CHECK (line_total >= 0)
);

CREATE INDEX order_extras_order_idx ON order_extras (order_id);
CREATE INDEX order_extras_item_idx ON order_extras (menu_item_id);

CREATE TABLE order_change_requests (
    id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id       UUID        NOT NULL REFERENCES orders (id),
    kind           VARCHAR(6)  NOT NULL CHECK (kind IN ('EDIT', 'CANCEL')),
    status         VARCHAR(8)  NOT NULL DEFAULT 'PENDING'
                   CHECK (status IN ('PENDING', 'APPROVED', 'REJECTED', 'LAPSED')),
    proposed_order JSONB,
    requested_at   TIMESTAMPTZ NOT NULL,
    decided_at     TIMESTAMPTZ,
    decided_by     UUID REFERENCES users (id),
    note           VARCHAR(500),
    CONSTRAINT order_change_requests_edit_has_proposal CHECK ((kind = 'EDIT') = (proposed_order IS NOT NULL))
);

CREATE UNIQUE INDEX order_change_requests_one_pending_idx ON order_change_requests (order_id) WHERE status = 'PENDING';
CREATE INDEX order_change_requests_status_idx ON order_change_requests (status, requested_at);

CREATE TABLE order_status_history (
    id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id   UUID         NOT NULL REFERENCES orders (id),
    old_status VARCHAR(12),
    new_status VARCHAR(12)  NOT NULL,
    changed_by UUID REFERENCES users (id),
    note       VARCHAR(500),
    created_at TIMESTAMPTZ  NOT NULL DEFAULT now()
);

CREATE INDEX order_status_history_order_idx ON order_status_history (order_id, created_at);

CREATE TABLE notifications (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    customer_id UUID         NOT NULL REFERENCES customers (user_id),
    type        VARCHAR(20)  NOT NULL CHECK (type IN
                ('ORDER_CONFIRMED', 'ORDER_REJECTED', 'ORDER_CANCELLED', 'CHANGE_APPROVED', 'CHANGE_REJECTED',
                 'BILL_FINALISED')),
    title       VARCHAR(120) NOT NULL,
    body        VARCHAR(500) NOT NULL,
    link        VARCHAR(200),
    read_at     TIMESTAMPTZ,
    created_at  TIMESTAMPTZ  NOT NULL DEFAULT now()
);

CREATE INDEX notifications_customer_idx ON notifications (customer_id, read_at, created_at DESC);
