-- Statement uploads. Each upload is parsed into transactions and summarized.
CREATE TABLE public.uploads (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    bank_account_id UUID REFERENCES public.bank_accounts(id) ON DELETE SET NULL,
    filename TEXT NOT NULL,
    file_url TEXT,                       -- storage path once persistence is wired
    file_type TEXT NOT NULL DEFAULT 'csv' CHECK (file_type IN ('csv', 'pdf')),
    status TEXT NOT NULL DEFAULT 'processing'
        CHECK (status IN ('processing', 'waiting_input', 'completed', 'failed')),
    parsing_profile JSONB,               -- adapter used, column mapping
    error_details TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX ix_uploads_user_id ON public.uploads(user_id);
CREATE INDEX ix_uploads_bank_account_id ON public.uploads(bank_account_id);

ALTER TABLE public.uploads ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own uploads" ON public.uploads
    FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can insert own uploads" ON public.uploads
    FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update own uploads" ON public.uploads
    FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can delete own uploads" ON public.uploads
    FOR DELETE USING (auth.uid() = user_id);

CREATE TRIGGER uploads_updated_at
    BEFORE UPDATE ON public.uploads
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
