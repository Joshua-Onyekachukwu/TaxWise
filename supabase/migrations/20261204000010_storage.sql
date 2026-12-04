-- Private storage bucket for uploaded bank statements
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
    'statements',
    'statements',
    false,
    52428800, -- 50 MiB
    ARRAY['text/csv', 'application/pdf', 'application/vnd.ms-excel',
          'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
          'text/plain', 'application/octet-stream']
)
ON CONFLICT (id) DO NOTHING;

-- Users can read/write only their own statement files.
-- Path convention: {user_id}/{upload_id}/{filename}
CREATE POLICY "Users can read own statement files" ON storage.objects
    FOR SELECT TO authenticated
    USING (bucket_id = 'statements' AND (storage.foldername(name))[1] = auth.uid()::text);

CREATE POLICY "Users can upload own statement files" ON storage.objects
    FOR INSERT TO authenticated
    WITH CHECK (bucket_id = 'statements' AND (storage.foldername(name))[1] = auth.uid()::text);

CREATE POLICY "Users can update own statement files" ON storage.objects
    FOR UPDATE TO authenticated
    USING (bucket_id = 'statements' AND (storage.foldername(name))[1] = auth.uid()::text);

CREATE POLICY "Users can delete own statement files" ON storage.objects
    FOR DELETE TO authenticated
    USING (bucket_id = 'statements' AND (storage.foldername(name))[1] = auth.uid()::text);
