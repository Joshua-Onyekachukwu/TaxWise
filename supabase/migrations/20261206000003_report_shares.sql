-- Share links for tax reports. A share token grants read-only access to a
-- user's report data via /shared-report/[token] — the unguessable UUID is
-- the credential. Owners manage (create/revoke) their own shares; expiry
-- defaults to 30 days.
CREATE TABLE public.report_shares (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    token UUID NOT NULL DEFAULT gen_random_uuid() UNIQUE,
    label TEXT, -- e.g. "For accountant - Dec 2026"
    expires_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '30 days'),
    revoked_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX ix_report_shares_token ON public.report_shares(token);
CREATE INDEX ix_report_shares_user_id ON public.report_shares(user_id);

ALTER TABLE public.report_shares ENABLE ROW LEVEL SECURITY;

-- Owners can see and manage their own share links. Public read access is
-- handled server-side via the service role after token + expiry checks.
CREATE POLICY "Users can view own shares" ON public.report_shares
    FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can create own shares" ON public.report_shares
    FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update own shares" ON public.report_shares
    FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can delete own shares" ON public.report_shares
    FOR DELETE USING (auth.uid() = user_id);
