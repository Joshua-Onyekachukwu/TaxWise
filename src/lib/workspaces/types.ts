// Workspace (team account) types — scaffolding for the paused team feature.
// Mirrors public.workspaces / public.workspace_members in
// supabase/migrations/20261207000000_workspaces.sql.

export type WorkspaceRole = "owner" | "admin" | "member" | "accountant";

export type WorkspaceMemberStatus = "active" | "invited";

export interface Workspace {
  id: string;
  name: string;
  owner_id: string;
  created_at: string; // ISO timestamp
}

export interface WorkspaceMember {
  workspace_id: string;
  user_id: string;
  role: WorkspaceRole;
  invited_email: string | null;
  status: WorkspaceMemberStatus;
  invited_at: string | null;
  joined_at: string | null;
}

// ---- helpers ---------------------------------------------------------------

const ROLE_RANK: Record<WorkspaceRole, number> = {
  owner: 3,
  admin: 2,
  accountant: 1,
  member: 0,
};

/** True when `actor`'s role is at least as privileged as `required`. */
export function hasWorkspaceRole(
  actor: WorkspaceRole | null | undefined,
  required: WorkspaceRole
): boolean {
  if (!actor) return false;
  return ROLE_RANK[actor] >= ROLE_RANK[required];
}

/** Roles allowed to manage (invite/remove) members. */
export function canManageMembers(role: WorkspaceRole | null | undefined): boolean {
  return hasWorkspaceRole(role, "admin");
}

/** Roles allowed to view shared financial data. */
export function canViewWorkspaceData(role: WorkspaceRole | null | undefined): boolean {
  return hasWorkspaceRole(role, "member");
}

/** Label for display; invited rows may not have a user yet. */
export function memberDisplayName(member: WorkspaceMember): string {
  return member.invited_email ?? member.user_id;
}
