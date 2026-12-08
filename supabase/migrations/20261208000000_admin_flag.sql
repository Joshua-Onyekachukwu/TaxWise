-- Admin flag on profiles. RLS policies are unchanged: regular users can only
-- read their own profile row, and is_admin is only ever written via the
-- service role (scripts/make-admin.cjs or the Supabase dashboard).
ALTER TABLE public.profiles
    ADD COLUMN IF NOT EXISTS is_admin BOOLEAN NOT NULL DEFAULT FALSE;
