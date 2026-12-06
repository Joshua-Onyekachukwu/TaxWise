import { NextRequest, NextResponse } from "next/server";
import { createClient, SupabaseClient } from "@supabase/supabase-js";
import { rateLimit, rateLimitResponse } from "@/lib/server/rate-limit";

export const runtime = "nodejs";

const DELETE_LIMIT = 5; // per user per hour
const DELETE_WINDOW_MS = 60 * 60 * 1000;

function admin() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );
}

/**
 * Recursively collect file paths under `prefix` in a storage bucket.
 * Folder entries returned by storage.list() have `id === null`.
 */
async function collectStorageFiles(
  supabase: SupabaseClient,
  bucket: string,
  prefix: string,
  depth: number,
  out: string[]
): Promise<void> {
  if (depth > 5) return;
  const { data, error } = await supabase.storage
    .from(bucket)
    .list(prefix, { limit: 1000 });
  if (error || !data) return;

  for (const item of data) {
    const itemPath = `${prefix}/${item.name}`;
    if (item.id === null) {
      // Folder — recurse
      await collectStorageFiles(supabase, bucket, itemPath, depth + 1, out);
    } else {
      out.push(itemPath);
    }
  }
}

/**
 * Best-effort deletion of a user's files in the private storage buckets.
 * DB rows cascade on auth user deletion, but storage.objects rows/files do
 * NOT — orphaned files would otherwise remain. Failures here must not block
 * account deletion, so all errors are swallowed after logging.
 */
async function deleteUserStorageFiles(supabase: SupabaseClient, userId: string) {
  for (const bucket of ["statements", "receipts"]) {
    try {
      const paths: string[] = [];
      await collectStorageFiles(supabase, bucket, userId, 0, paths);
      // storage.remove accepts up to ~100 paths per call in practice; chunk to be safe.
      for (let i = 0; i < paths.length; i += 100) {
        const chunk = paths.slice(i, i + 100);
        const { error } = await supabase.storage.from(bucket).remove(chunk);
        if (error) {
          console.error(`[account-delete] storage cleanup failed for ${bucket}:`, error.message);
        }
      }
    } catch (e) {
      console.error(`[account-delete] storage cleanup error for ${bucket}:`, e);
    }
  }
}

/**
 * DELETE /api/account
 * Permanently deletes the authenticated user's account and all associated
 * data. Every user-owned table has `REFERENCES auth.users(id) ON DELETE
 * CASCADE` (verified in supabase/migrations), so deleting the auth user via
 * the admin API removes profiles, bank_accounts, categories, uploads,
 * transactions, rules, upload_summaries, deduction_reviews, reports,
 * transaction_receipts, report_shares, and subscriptions.
 */
export async function DELETE(req: NextRequest) {
  try {
    const supabase = admin();

    // Auth: require a valid user JWT
    const authHeader = req.headers.get("authorization") || "";
    const token = authHeader.replace("Bearer ", "");
    const { data: { user }, error: authError } = await supabase.auth.getUser(token);
    if (authError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Rate limit: 5 deletions / hour / user
    const rl = rateLimit(`account-delete:${user.id}`, DELETE_LIMIT, DELETE_WINDOW_MS);
    if (!rl.allowed) {
      return rateLimitResponse(rl.retryAfterMs);
    }

    // Remove uploaded files first (storage objects do not cascade).
    await deleteUserStorageFiles(supabase, user.id);

    // Delete the auth user — cascades all user data across public tables.
    const { error: deleteError } = await supabase.auth.admin.deleteUser(user.id);
    if (deleteError) {
      return NextResponse.json({ error: deleteError.message }, { status: 500 });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
