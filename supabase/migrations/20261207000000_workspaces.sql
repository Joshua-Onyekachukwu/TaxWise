-- ============================================================================
-- WORKSPACES (team accounts) — scaffolding only
-- ============================================================================
-- A workspace groups multiple auth users (owner, admins, members, accountants)
-- so a business can share one set of tax data. This migration creates ONLY the
-- two new tables + RLS policies. It deliberately does NOT touch existing table
-- RLS (profiles, bank_accounts, transactions, ...).
--
-- PLANNED MIGRATION PATH (do not implement yet — feature is paused for launch):
--   1. Add `workspace_id UUID NULL REFERENCES public.workspaces(id) ON DELETE
--      SET NULL` to data tables that should be shareable
--      (bank_accounts, transactions, reports, uploads, deduction_reviews).
--   2. Extend RLS on those tables so access is granted when
--      `workspace_id IN (SELECT workspace_id FROM workspace_members WHERE
--      user_id = auth.uid() AND status = 'active')`, in addition to the
--      existing owner-only policies.
--   3. Add UI/API for inviting members (invite → invited_email + status
--      'invited' → accept sets user_id + status 'active' + joined_at).
--   4. Decide data model: per-workspace shared books vs. member-owned data.
-- ============================================================================

CREATE TABLE public.workspaces (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    owner_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.workspaces ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.workspace_members (
    workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    role TEXT NOT NULL DEFAULT 'member' CHECK (role IN ('owner', 'admin', 'member', 'accountant')),
    invited_email TEXT,
    status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'invited')),
    invited_at TIMESTAMPTZ DEFAULT NOW(),
    joined_at TIMESTAMPTZ,
    PRIMARY KEY (workspace_id, user_id)
);

ALTER TABLE public.workspace_members ENABLE ROW LEVEL SECURITY;

-- Anyone can see the workspace row they belong to (via member list policy).
CREATE POLICY "Members can view their workspace" ON public.workspaces
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM public.workspace_members m
            WHERE m.workspace_id = workspaces.id
              AND m.user_id = auth.uid()
        )
    );

-- Owner creates the workspace and becomes its owner member row.
CREATE POLICY "Authenticated users can create workspaces" ON public.workspaces
    FOR INSERT WITH CHECK (auth.uid() = owner_id);

-- Only the owner can rename/delete the workspace.
CREATE POLICY "Owner can update workspace" ON public.workspaces
    FOR UPDATE USING (
        EXISTS (
            SELECT 1 FROM public.workspace_members m
            WHERE m.workspace_id = workspaces.id
              AND m.user_id = auth.uid()
              AND m.role = 'owner'
        )
    ) WITH CHECK (
        EXISTS (
            SELECT 1 FROM public.workspace_members m
            WHERE m.workspace_id = workspaces.id
              AND m.user_id = auth.uid()
              AND m.role = 'owner'
        )
    );

CREATE POLICY "Owner can delete workspace" ON public.workspaces
    FOR DELETE USING (owner_id = auth.uid());

-- Members can view their workspace's member list.
CREATE POLICY "Members can view member list" ON public.workspace_members
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM public.workspace_members m2
            WHERE m2.workspace_id = workspace_members.workspace_id
              AND m2.user_id = auth.uid()
        )
    );

-- Owner can insert/remove/manage member rows.
CREATE POLICY "Owner can manage members" ON public.workspace_members
    FOR ALL USING (
        EXISTS (
            SELECT 1 FROM public.workspace_members m
            WHERE m.workspace_id = workspace_members.workspace_id
              AND m.user_id = auth.uid()
              AND m.role = 'owner'
        )
    ) WITH CHECK (
        EXISTS (
            SELECT 1 FROM public.workspace_members m
            WHERE m.workspace_id = workspace_members.workspace_id
              AND m.user_id = auth.uid()
              AND m.role = 'owner'
        )
    );

-- A user can always see their own membership row (even before owner policies).
CREATE POLICY "Users can view own membership" ON public.workspace_members
    FOR SELECT USING (user_id = auth.uid());
