-- Milestone 2: catalogue, daily menus and business settings.
-- See docs/DATABASE_DESIGN.md §2 and BUSINESS_RULES §1, §3, §5.

CREATE TABLE catalogue_items (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    kind        VARCHAR(8)     NOT NULL CHECK (kind IN ('SABJI', 'DAL', 'BASE', 'EXTRA')),
    name        VARCHAR(80)    NOT NULL CHECK (length(trim(name)) > 0),
    description VARCHAR(300),
    set_size    INTEGER        CHECK (set_size > 0),
    price       NUMERIC(12, 2) CHECK (price > 0),
    is_active   BOOLEAN        NOT NULL DEFAULT TRUE,
    created_at  TIMESTAMPTZ    NOT NULL DEFAULT now(),
    updated_at  TIMESTAMPTZ    NOT NULL DEFAULT now(),
    CONSTRAINT catalogue_items_price_only_for_extras CHECK ((price IS NOT NULL) = (kind = 'EXTRA')),
    CONSTRAINT catalogue_items_set_size_only_for_bases CHECK (set_size IS NULL OR kind = 'BASE')
);

-- No two items of the same kind with the same name ("Roti" and "roti" are the same base).
CREATE UNIQUE INDEX catalogue_items_kind_name_idx ON catalogue_items (kind, lower(name));

CREATE TABLE menus (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    menu_date           DATE        NOT NULL UNIQUE,
    status              VARCHAR(10) NOT NULL DEFAULT 'DRAFT' CHECK (status IN ('DRAFT', 'PUBLISHED')),
    deadline_at         TIMESTAMPTZ NOT NULL,
    closing_at          TIMESTAMPTZ NOT NULL,
    late_orders_enabled BOOLEAN     NOT NULL DEFAULT TRUE,
    tiffin_limit        INTEGER     CHECK (tiffin_limit >= 0),
    next_order_seq      INTEGER     NOT NULL DEFAULT 1 CHECK (next_order_seq > 0),
    published_at        TIMESTAMPTZ,
    created_by          UUID        NOT NULL REFERENCES users (id),
    created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT menus_deadline_not_after_closing CHECK (deadline_at <= closing_at),
    CONSTRAINT menus_published_at_when_published CHECK ((status = 'PUBLISHED') = (published_at IS NOT NULL))
);

CREATE TABLE menu_items (
    id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    menu_id           UUID    NOT NULL REFERENCES menus (id),
    catalogue_item_id UUID    NOT NULL REFERENCES catalogue_items (id),
    item_limit        INTEGER CHECK (item_limit >= 0),
    is_available      BOOLEAN NOT NULL DEFAULT TRUE,
    sort_order        INTEGER NOT NULL DEFAULT 0,
    CONSTRAINT menu_items_once_per_menu UNIQUE (menu_id, catalogue_item_id)
);

CREATE INDEX menu_items_catalogue_item_idx ON menu_items (catalogue_item_id);

-- Business defaults as key/value rows; the settings service reads and validates them as one typed record.
CREATE TABLE app_settings (
    key        VARCHAR(40) PRIMARY KEY,
    value      TEXT        NOT NULL,
    updated_by UUID        REFERENCES users (id),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

INSERT INTO app_settings (key, value) VALUES
    ('default_deadline_time', '10:30'),
    ('default_closing_time', '12:00'),
    ('standard_half_price', '60.00'),
    ('standard_full_price', '80.00'),
    ('confirmed_by_text', '11:00'),
    ('whatsapp_number', '');
