-- Auto-categorization rules (keyword → category/deductible)
CREATE TABLE public.rules (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    match_field TEXT NOT NULL DEFAULT 'description', -- 'description', 'amount', etc.
    match_pattern TEXT NOT NULL,                      -- e.g. 'contains:Uber'
    action_category_id UUID REFERENCES public.categories(id) ON DELETE CASCADE,
    action_deductible BOOLEAN,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX ix_rules_user_id ON public.rules(user_id);

ALTER TABLE public.rules ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own rules" ON public.rules
    FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can manage own rules" ON public.rules
    FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
