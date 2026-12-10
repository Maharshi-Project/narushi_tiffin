-- Split the catalogue kind BASE into BREAD and RICE. A pair is still one dish plus one base (a bread or a rice).
-- See docs/DATABASE_DESIGN.md §2 and BUSINESS_RULES §3.
-- Only catalogue_items.kind stores the kind; orders snapshot names and set sizes, not kinds.

-- The kind CHECK was declared inline in V3, so PostgreSQL named it catalogue_items_kind_check.
ALTER TABLE catalogue_items DROP CONSTRAINT catalogue_items_kind_check;
ALTER TABLE catalogue_items DROP CONSTRAINT catalogue_items_set_size_only_for_bases;

-- Bases with a set size are countable breads (roti, puri); the rest are rice.
UPDATE catalogue_items SET kind = 'BREAD' WHERE kind = 'BASE' AND set_size IS NOT NULL;
UPDATE catalogue_items SET kind = 'RICE' WHERE kind = 'BASE';

ALTER TABLE catalogue_items
    ADD CONSTRAINT catalogue_items_kind_check CHECK (kind IN ('SABJI', 'DAL', 'BREAD', 'RICE', 'EXTRA')),
    ADD CONSTRAINT catalogue_items_set_size_only_for_breads CHECK (set_size IS NULL OR kind = 'BREAD');
