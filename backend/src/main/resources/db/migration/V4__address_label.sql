-- A customer's own name for an address, e.g. Home, Office, Work.
ALTER TABLE customer_addresses ADD COLUMN label VARCHAR(30);
