-- Normalized transaction ledger.
CREATE TABLE public.transactions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    upload_id UUID REFERENCES public.uploads(id) ON DELETE SET NULL,
    bank_account_id UUID REFERENCES public.bank_accounts(id) ON DELETE SET NULL,

    date DATE NOT NULL,
    description TEXT NOT NULL,
    amount NUMERIC(14, 2) NOT NULL CHECK (amount >= 0), -- always positive
    type TEXT NOT NULL CHECK (type IN ('income', 'expense')),
    currency TEXT NOT NULL DEFAULT 'NGN',
    source TEXT NOT NULL DEFAULT 'upload', -- 'upload' | 'manual'

    category_id UUID REFERENCES public.categories(id) ON DELETE SET NULL,
    is_deductible BOOLEAN NOT NULL DEFAULT FALSE,
    deductible_confidence NUMERIC(3, 2),

    fingerprint TEXT,                    -- dedup hash
    is_transfer BOOLEAN NOT NULL DEFAULT FALSE,
    transfer_match_id UUID REFERENCES public.transactions(id) ON DELETE SET NULL,

    raw_row JSONB,
    status TEXT NOT NULL DEFAULT 'pending_review'
        CHECK (status IN ('pending_review', 'approved', 'rejected')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX ix_transactions_user_date ON public.transactions(user_id, date DESC);
CREATE INDEX ix_transactions_upload_id ON public.transactions(upload_id);
CREATE INDEX ix_transactions_bank_account ON public.transactions(bank_account_id);
CREATE INDEX ix_transactions_category ON public.transactions(category_id);
CREATE INDEX ix_transactions_fingerprint ON public.transactions(user_id, fingerprint);
-- Dedup enforcement: same fingerprint cannot be inserted twice for a user.
-- UNIQUE (not partial index) so PostgREST upserts can use ON CONFLICT inference.
-- Multiple NULL fingerprints are allowed (manual entries without fingerprints).
ALTER TABLE public.transactions
    ADD CONSTRAINT ux_transactions_user_fingerprint
    UNIQUE (user_id, fingerprint);

ALTER TABLE public.transactions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own transactions" ON public.transactions
    FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can insert own transactions" ON public.transactions
    FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update own transactions" ON public.transactions
    FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can delete own transactions" ON public.transactions
    FOR DELETE USING (auth.uid() = user_id);

CREATE TRIGGER transactions_updated_at
    BEFORE UPDATE ON public.transactions
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
