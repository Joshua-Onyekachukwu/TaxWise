-- Billing subscriptions: one row per user tracking their Paystack plan.
CREATE TABLE public.subscriptions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    plan TEXT NOT NULL DEFAULT 'free',            -- matches src/lib/billing config plan id (e.g. 'pro')
    status TEXT NOT NULL DEFAULT 'active',        -- 'active' | 'pending' | 'past_due' | 'cancelled'
    paystack_customer_code TEXT,
    paystack_subscription_code TEXT,
    current_period_end TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT subscriptions_user_id_key UNIQUE (user_id)
);

CREATE INDEX ix_subscriptions_paystack_customer_code ON public.subscriptions(paystack_customer_code);
CREATE INDEX ix_subscriptions_paystack_subscription_code ON public.subscriptions(paystack_subscription_code);

ALTER TABLE public.subscriptions ENABLE ROW LEVEL SECURITY;

-- Users may only read their own subscription. Writes happen exclusively via
-- the service role (webhook handler), which bypasses RLS.
CREATE POLICY "Users can view own subscription" ON public.subscriptions
    FOR SELECT USING (auth.uid() = user_id);

CREATE TRIGGER subscriptions_updated_at
    BEFORE UPDATE ON public.subscriptions
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
