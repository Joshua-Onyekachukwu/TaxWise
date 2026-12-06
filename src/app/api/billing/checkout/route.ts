import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { BILLING_PLANS } from "@/lib/billing/config";

export const runtime = "nodejs";

const PAYSTACK_BASE = "https://api.paystack.co";

function admin() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );
}

type PaystackInitResponse = {
  status: boolean;
  message: string;
  data?: {
    authorization_url: string;
    access_code: string;
    reference: string;
  };
};

export async function POST(req: NextRequest) {
  try {
    const supabase = admin();

    // Auth: same Bearer-token pattern as /api/upload-statement and /api/queue-analysis
    const authHeader = req.headers.get("authorization") || "";
    const token = authHeader.replace("Bearer ", "");
    const { data: { user }, error: authError } = await supabase.auth.getUser(token);
    if (authError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (!user.email) {
      return NextResponse.json({ error: "User has no email address" }, { status: 400 });
    }

    // Validate plan
    const body = await req.json().catch(() => ({}));
    const planId = String(body?.planId ?? body?.plan ?? "").toLowerCase();
    const plan = Object.values(BILLING_PLANS).find(p => p.id === planId);

    if (!plan) {
      return NextResponse.json(
        { error: `Unknown plan "${planId}". Valid plans: ${Object.values(BILLING_PLANS).map(p => p.id).join(", ")}` },
        { status: 400 }
      );
    }
    if (plan.price <= 0) {
      return NextResponse.json(
        { error: "The free plan does not require checkout" },
        { status: 400 }
      );
    }

    // Graceful degradation when Paystack keys are not configured
    const secretKey = process.env.PAYSTACK_SECRET_KEY;
    if (!secretKey) {
      return NextResponse.json(
        {
          error: "Billing is not configured on this server",
          code: "PAYSTACK_NOT_CONFIGURED",
          detail: "Set PAYSTACK_SECRET_KEY (and optionally PAYSTACK_PUBLIC_KEY) in the environment.",
        },
        { status: 503 }
      );
    }

    const res = await fetch(`${PAYSTACK_BASE}/transaction/initialize`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${secretKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        email: user.email,
        amount: plan.price, // kobo
        currency: plan.currency,
        plan: plan.paystackPlanCode || undefined,
        metadata: {
          user_id: user.id,
          plan_id: plan.id,
        },
      }),
    });

    const payload = (await res.json()) as PaystackInitResponse;

    if (!res.ok || !payload.status || !payload.data?.authorization_url) {
      return NextResponse.json(
        { error: payload.message || "Paystack initialization failed" },
        { status: 502 }
      );
    }

    return NextResponse.json({
      authorization_url: payload.data.authorization_url,
      reference: payload.data.reference,
      access_code: payload.data.access_code,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
