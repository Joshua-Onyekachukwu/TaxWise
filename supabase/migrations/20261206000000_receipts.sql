-- Receipt attachments for transactions.
-- Receipts live in a private 'receipts' storage bucket and are tracked in
-- public.transaction_receipts. Path convention: {user_id}/receipts/{transaction_id}/{filename}

-- Private storage bucket for receipt images and PDFs (10 MiB limit).
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
    'receipts',
    'receipts',
    false,
    10485760, -- 10 MiB
    ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/gif',
          'image/heic', 'image/heif', 'application/pdf']
)
ON CONFLICT (id) DO NOTHING;

-- Users can read/write only their own receipt files.
CREATE POLICY "Users can read own receipt files" ON storage.objects
    FOR SELECT TO authenticated
    USING (bucket_id = 'receipts' AND (storage.foldername(name))[1] = auth.uid()::text);

CREATE POLICY "Users can upload own receipt files" ON storage.objects
    FOR INSERT TO authenticated
    WITH CHECK (bucket_id = 'receipts' AND (storage.foldername(name))[1] = auth.uid()::text);

CREATE POLICY "Users can update own receipt files" ON storage.objects
    FOR UPDATE TO authenticated
    USING (bucket_id = 'receipts' AND (storage.foldername(name))[1] = auth.uid()::text);

CREATE POLICY "Users can delete own receipt files" ON storage.objects
    FOR DELETE TO authenticated
    USING (bucket_id = 'receipts' AND (storage.foldername(name))[1] = auth.uid()::text);

-- Receipt metadata table linking files to transactions.
CREATE TABLE public.transaction_receipts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    transaction_id UUID NOT NULL REFERENCES public.transactions(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    storage_path TEXT NOT NULL,
    filename TEXT NOT NULL,
    mime_type TEXT,
    size_bytes INTEGER,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX ix_transaction_receipts_transaction ON public.transaction_receipts(transaction_id);
CREATE INDEX ix_transaction_receipts_user ON public.transaction_receipts(user_id);

ALTER TABLE public.transaction_receipts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own receipts" ON public.transaction_receipts
    FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can insert own receipts" ON public.transaction_receipts
    FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update own receipts" ON public.transaction_receipts
    FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can delete own receipts" ON public.transaction_receipts
    FOR DELETE USING (auth.uid() = user_id);
