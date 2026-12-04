-- User review decisions on transactions (deductible classification overrides)
CREATE TABLE public.deduction_reviews (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    transaction_id UUID NOT NULL REFERENCES public.transactions(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    user_decision TEXT NOT NULL CHECK (user_decision IN ('business', 'mixed', 'personal')),
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (transaction_id)
);

CREATE INDEX ix_deduction_reviews_user_id ON public.deduction_reviews(user_id);

ALTER TABLE public.deduction_reviews ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own deduction reviews" ON public.deduction_reviews
    FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can manage own deduction reviews" ON public.deduction_reviews
    FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
