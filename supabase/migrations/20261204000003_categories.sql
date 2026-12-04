-- Categories: system defaults (user_id IS NULL) + user-defined categories.
CREATE TABLE public.categories (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE, -- NULL = system default
    name TEXT NOT NULL,
    type TEXT NOT NULL CHECK (type IN ('income', 'expense')),
    is_system_default BOOLEAN NOT NULL DEFAULT FALSE,
    is_deductible BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;

-- Authenticated users can read system defaults and their own categories.
CREATE POLICY "Read system and own categories" ON public.categories
    FOR SELECT TO authenticated
    USING (user_id IS NULL OR user_id = auth.uid());
CREATE POLICY "Users can insert own categories" ON public.categories
    FOR INSERT TO authenticated
    WITH CHECK (user_id = auth.uid());
CREATE POLICY "Users can update own categories" ON public.categories
    FOR UPDATE TO authenticated
    USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE POLICY "Users can delete own categories" ON public.categories
    FOR DELETE TO authenticated
    USING (user_id = auth.uid());

-- Seed system default categories (mirrors supabase/functions/_shared/analysis/constants.ts)
INSERT INTO public.categories (user_id, name, type, is_system_default, is_deductible) VALUES
    (NULL, 'Salary', 'income', TRUE, FALSE),
    (NULL, 'Freelance', 'income', TRUE, FALSE),
    (NULL, 'Investments', 'income', TRUE, FALSE),
    (NULL, 'Internet & Utilities', 'expense', TRUE, TRUE),
    (NULL, 'Software & Subscriptions', 'expense', TRUE, TRUE),
    (NULL, 'Office Supplies', 'expense', TRUE, TRUE),
    (NULL, 'Rent (Office)', 'expense', TRUE, TRUE),
    (NULL, 'Professional Fees', 'expense', TRUE, TRUE),
    (NULL, 'Transport (Business)', 'expense', TRUE, TRUE),
    (NULL, 'Education & Training', 'expense', TRUE, TRUE),
    (NULL, 'Groceries', 'expense', TRUE, FALSE),
    (NULL, 'Entertainment', 'expense', TRUE, FALSE),
    (NULL, 'Dining Out', 'expense', TRUE, FALSE),
    (NULL, 'Rent (Home)', 'expense', TRUE, FALSE),
    (NULL, 'Personal Care', 'expense', TRUE, FALSE),
    (NULL, 'Charity', 'expense', TRUE, FALSE),
    (NULL, 'Uncategorized', 'expense', TRUE, FALSE);
