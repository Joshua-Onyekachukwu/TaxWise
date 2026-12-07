import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { sendEmail } from "@/lib/server/email";

export const runtime = "nodejs";

function admin() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );
}

// Nigerian self-employed PIT remittance due dates (see src/lib/tax/nigeria.ts
// quarterlyPayments): 21st of the month after each quarter ends.
function remittanceDueDates(now: Date): { label: string; due: Date }[] {
  const y = now.getUTCFullYear();
  const dates = [
    { label: "Q1", due: new Date(Date.UTC(y, 3, 21)) },   // Apr 21
    { label: "Q2", due: new Date(Date.UTC(y, 6, 21)) },   // Jul 21
    { label: "Q3", due: new Date(Date.UTC(y, 9, 21)) },   // Oct 21
    { label: "Q4", due: new Date(Date.UTC(y + 1, 0, 21)) }, // Jan 21
  ];
  // Include the previous year's Q4 if its due date is still within the window.
  dates.push({ label: "Q4 (prev)", due: new Date(Date.UTC(y - 1 + 1, 0, 21)) });
  return dates;
}

export async function GET(req: NextRequest) {
  const cronSecret = process.env.CRON_SECRET;
  // Endpoint is invisible when CRON_SECRET is not configured.
  if (!cronSecret) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  const auth = req.headers.get("authorization") || "";
  if (auth !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const supabase = admin();
    const now = new Date();
    const inSevenDays = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);

    const dueSoon = remittanceDueDates(now).filter(
      d => d.due >= now && d.due <= inSevenDays
    );

    let checked = 0;
    let sent = 0;
    let skipped = 0;

    if (dueSoon.length > 0) {
      const { data: profiles, error } = await supabase
        .from("profiles")
        .select("user_id, email, user_type, country_code")
        .in("user_type", ["freelancer", "business"])
        .eq("country_code", "NG")
        .limit(100);

      if (error) throw error;

      for (const p of profiles ?? []) {
        checked++;
        if (!p.email) {
          skipped++;
          continue;
        }
        const quarters = dueSoon.map(d => d.label).join(", ");
        const result = await sendEmail({
          to: p.email,
          subject: "Taxwise reminder: quarterly tax remittance due soon",
          html: `
            <p>Hi,</p>
            <p>Your Nigerian quarterly tax remittance for <strong>${quarters}</strong>
            is due within 7 days. Log in to Taxwise to review your estimated
            payment and file on time.</p>
            <p>— Taxwise</p>
          `,
        });
        if (result.sent) sent++;
        else skipped++;
      }
    }

    return NextResponse.json({ checked, sent, skipped });
  } catch (err) {
    console.error("[cron/tax-reminders]", err);
    return NextResponse.json({ error: "Internal error" }, { status: 500 });
  }
}
