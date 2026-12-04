-- Pre-computed per-upload aggregates powering the dashboard.
CREATE TABLE public.upload_summaries (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    upload_id UUID NOT NULL REFERENCES public.uploads(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,

    income_total NUMERIC(14, 2) NOT NULL DEFAULT 0,
    expense_total NUMERIC(14, 2) NOT NULL DEFAULT 0,
    net_total NUMERIC(14, 2) NOT NULL DEFAULT 0,
    deductible_total NUMERIC(14, 2) NOT NULL DEFAULT 0,
    taxable_income NUMERIC(14, 2) NOT NULL DEFAULT 0,
    estimated_tax NUMERIC(14, 2) NOT NULL DEFAULT 0,

    by_category JSONB,          -- { "Transport (Business)": { amount, percent } }
    by_month JSONB,             -- { "2026-01": { income, expense } }
    top_merchants JSONB,        -- [{ name, amount, count }]
    largest_transactions JSONB, -- { income: [...], expense: [...] }
    deductible_breakdown JSONB, -- { deductible: n, personal: n, review: n } (amounts or counts)

    uncategorized_count INTEGER NOT NULL DEFAULT 0,
    quality_flags JSONB,        -- { possible_duplicates, has_uncategorized, ... }

    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),

    UNIQUE (upload_id)
);

CREATE INDEX ix_upload_summaries_user_id ON public.upload_summaries(user_id);

ALTER TABLE public.upload_summaries ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own summaries" ON public.upload_summaries
    FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can insert own summaries" ON public.upload_summaries
    FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update own summaries" ON public.upload_summaries
    FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can delete own summaries" ON public.upload_summaries
    FOR DELETE USING (auth.uid() = user_id);

CREATE TRIGGER upload_summaries_updated_at
    BEFORE UPDATE ON public.upload_summaries
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
