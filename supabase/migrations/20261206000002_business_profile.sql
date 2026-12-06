-- Business/tax profile fields needed for Nigerian tax reporting.
-- TIN and tax office (LGA) appear on official returns; capturing them lets
-- reports and the accountant pack carry the filer's identity.
ALTER TABLE public.profiles
    ADD COLUMN IF NOT EXISTS business_name TEXT,
    ADD COLUMN IF NOT EXISTS tin TEXT,
    ADD COLUMN IF NOT EXISTS tax_office TEXT,
    ADD COLUMN IF NOT EXISTS business_address TEXT,
    ADD COLUMN IF NOT EXISTS phone TEXT;
