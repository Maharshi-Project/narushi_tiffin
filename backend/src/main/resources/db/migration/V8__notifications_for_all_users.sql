-- Notifications for admins as well as customers (BUSINESS_RULES §12, DATABASE_DESIGN "Notifications and settings").
-- The recipient becomes any user, so customer_id → user_id referencing users (customers.user_id is users.id, so
-- existing rows keep pointing at the same person). Admin notification types are added.

ALTER TABLE notifications RENAME COLUMN customer_id TO user_id;
ALTER TABLE notifications DROP CONSTRAINT notifications_customer_id_fkey;
ALTER TABLE notifications
    ADD CONSTRAINT notifications_user_id_fkey FOREIGN KEY (user_id) REFERENCES users (id);
ALTER INDEX notifications_customer_idx RENAME TO notifications_user_idx;

ALTER TABLE notifications DROP CONSTRAINT notifications_type_check;
ALTER TABLE notifications ALTER COLUMN type TYPE VARCHAR(30);
ALTER TABLE notifications
    ADD CONSTRAINT notifications_type_check CHECK (type IN (
        -- to customers
        'ORDER_CONFIRMED', 'ORDER_REJECTED', 'ORDER_CANCELLED', 'CHANGE_APPROVED', 'CHANGE_REJECTED', 'BILL_FINALISED',
        -- to admins
        'CUSTOMER_SIGNED_UP', 'ORDER_PLACED', 'LATE_ORDER_PLACED', 'ORDER_CANCELLED_BY_CUSTOMER', 'CHANGE_REQUESTED'));
