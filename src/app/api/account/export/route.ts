import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { rateLimit, rateLimitResponse } from "@/lib/server/rate-limit";

export const runtime = "nodejs";

const EXPORT_LIMIT = 10; // per user per hour
const EXPORT_WINDOW_MS = 60 * 60 * 1000;

function admin() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );
}

/**
 * GET /api/account/export
 * Returns a JSON file download (GDPR-style data export) containing every row
 * the authenticated user owns. The user id is ALWAYS taken from the verified
 * Bearer token — never from a request parameter.
 */
export async function GET(req: NextRequest) {
  try {
    const supabase = admin();

    // Auth: require a valid user JWT
    const authHeader = req.headers.get("authorization") || "";
    const token = authHeader.replace("Bearer ", "");
    const { data: { user }, error: authError } = await supabase.auth.getUser(token);
    if (authError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Rate limit: 10 exports / hour / user
    const rl = rateLimit(`account-export:${user.id}`, EXPORT_LIMIT, EXPORT_WINDOW_MS);
    if (!rl.allowed) {
      return rateLimitResponse(rl.retryAfterMs);
    }

    const userId = user.id;

    // Fetch all user-owned tables in parallel. Every query is strictly
    // filtered by user_id = authenticated user.id (service role bypasses RLS,
    // so this filter is the only thing scoping the data).
    const [
      profileRes,
      bankAccountsRes,
      categoriesRes,
      rulesRes,
      uploadsRes,
      uploadSummariesRes,
      transactionsRes,
      deductionReviewsRes,
      reportsRes,
      receiptsRes,
      reportSharesRes,
      subscriptionsRes,
    ] = await Promise.all([
      supabase.from("profiles").select("*").eq("user_id", userId).maybeSingle(),
      supabase.from("bank_accounts").select("*").eq("user_id", userId),
      supabase.from("categories").select("*").eq("user_id", userId),
      supabase.from("rules").select("*").eq("user_id", userId),
      supabase.from("uploads").select("*").eq("user_id", userId),
      supabase.from("upload_summaries").select("*").eq("user_id", userId),
      supabase.from("transactions").select("*").eq("user_id", userId),
      supabase.from("deduction_reviews").select("*").eq("user_id", userId),
      supabase.from("reports").select("*").eq("user_id", userId),
      supabase.from("transaction_receipts").select("*").eq("user_id", userId),
      supabase.from("report_shares").select("*").eq("user_id", userId),
      supabase.from("subscriptions").select("*").eq("user_id", userId).maybeSingle(),
    ]);

    // Surface the first query error rather than silently exporting partial data.
    const firstError = [
      profileRes, bankAccountsRes, categoriesRes, rulesRes, uploadsRes,
      uploadSummariesRes, transactionsRes, deductionReviewsRes, reportsRes,
      receiptsRes, reportSharesRes, subscriptionsRes,
    ].find(r => r.error)?.error;
    if (firstError) {
      return NextResponse.json({ error: firstError.message }, { status: 500 });
    }

    const payload = {
      exported_at: new Date().toISOString(),
      account: {
        id: user.id,
        email: user.email ?? null,
        created_at: user.created_at ?? null,
      },
      profile: profileRes.data ?? null,
      bank_accounts: bankAccountsRes.data ?? [],
      categories: categoriesRes.data ?? [],
      rules: rulesRes.data ?? [],
      uploads: uploadsRes.data ?? [],
      upload_summaries: uploadSummariesRes.data ?? [],
      transactions: transactionsRes.data ?? [],
      deduction_reviews: deductionReviewsRes.data ?? [],
      reports: reportsRes.data ?? [],
      transaction_receipts: receiptsRes.data ?? [],
      report_shares: reportSharesRes.data ?? [],
      subscriptions: subscriptionsRes.data ?? null,
    };

    const dateStamp = new Date().toISOString().slice(0, 10);
    const filename = `taxwise-data-export-${dateStamp}.json`;

    return new NextResponse(JSON.stringify(payload, null, 2), {
      status: 200,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
