-- Replace the partial unique index with a full UNIQUE constraint so
-- PostgREST `upsert ... on_conflict=user_id,fingerprint` works.
-- Idempotent: safe on both fresh and already-migrated databases.

DROP INDEX IF EXISTS public.ux_transactions_user_fingerprint;
ALTER TABLE public.transactions DROP CONSTRAINT IF EXISTS ux_transactions_user_fingerprint;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname = 'ux_transactions_user_fingerprint'
          AND conrelid = 'public.transactions'::regclass
    ) THEN
        ALTER TABLE public.transactions
            ADD CONSTRAINT ux_transactions_user_fingerprint
            UNIQUE (user_id, fingerprint);
    END IF;
END $$;
