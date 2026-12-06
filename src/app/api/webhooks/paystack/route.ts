import { NextRequest, NextResponse } from "next/server";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import crypto from "node:crypto";
import { BILLING_PLANS } from "@/lib/billing/config";

export const runtime = "nodejs";

const secret = process.env.PAYSTACK_SECRET_KEY || "";

function admin() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );
}

type PaystackEvent = {
  event: string;
  data: Record<string, any>;
};

function verifySignature(rawBody: string, signature: string | null): boolean {
  if (!secret || !signature) return false;
  // Paystack signs the raw request body with HMAC-SHA512 using the secret key.
  const expected = crypto.createHmac("sha512", secret).update(rawBody).digest("hex");
  const a = Buffer.from(expected, "utf8");
  const b = Buffer.from(signature, "utf8");
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

async function resolveUserId(
  supabase: SupabaseClient,
  opts: { userId?: string; customerCode?: string; email?: string }
): Promise<string | null> {
  if (opts.userId) return opts.userId;

  if (opts.customerCode) {
    const { data } = await supabase
      .from("subscriptions")
      .select("user_id")
      .eq("paystack_customer_code", opts.customerCode)
      .maybeSingle();
    if (data?.user_id) return data.user_id;
  }

  if (opts.email) {
    const { data } = await supabase
      .from("profiles")
      .select("user_id")
      .eq("email", opts.email)
      .maybeSingle();
    if (data?.user_id) return data.user_id;
  }

  return null;
}

function planIdFromCode(planCode?: string): string {
  if (!planCode) return "pro";
  const match = Object.values(BILLING_PLANS).find(p => p.paystackPlanCode === planCode);
  return match?.id ?? "pro";
}

async function upsertSubscription(
  supabase: SupabaseClient,
  userId: string,
  fields: {
    plan?: string;
    status?: string;
    paystack_customer_code?: string | null;
    paystack_subscription_code?: string | null;
    current_period_end?: string | null;
  }
) {
  const now = new Date().toISOString();
  const { error } = await supabase.from("subscriptions").upsert(
    {
      user_id: userId,
      plan: fields.plan ?? "pro",
      status: fields.status ?? "active",
      paystack_customer_code: fields.paystack_customer_code ?? null,
      paystack_subscription_code: fields.paystack_subscription_code ?? null,
      current_period_end: fields.current_period_end ?? null,
      updated_at: now,
    },
    { onConflict: "user_id" }
  );
  if (error) throw new Error(`subscriptions upsert failed: ${error.message}`);

  // Keep profiles.plan_id / subscription_status in sync (legacy billing columns).
  const profileUpdate: Record<string, string> = { updated_at: now };
  if (fields.plan) profileUpdate.plan_id = fields.plan;
  if (fields.status) profileUpdate.subscription_status = fields.status;
  if (fields.paystack_customer_code) profileUpdate.paystack_customer_code = fields.paystack_customer_code;
  if (fields.paystack_subscription_code) profileUpdate.paystack_sub_code = fields.paystack_subscription_code;
  await supabase.from("profiles").update(profileUpdate).eq("user_id", userId);
}

export async function POST(req: NextRequest) {
  try {
    const rawBody = await req.text();

    if (!verifySignature(rawBody, req.headers.get("x-paystack-signature"))) {
      return NextResponse.json({ message: "Invalid signature" }, { status: 401 });
    }

    const event = JSON.parse(rawBody) as PaystackEvent;
    const supabase = admin();
    const data = event.data ?? {};

    switch (event.event) {
      case "charge.success": {
        // One-time or subscription charge completed — activate the plan.
        const userId = await resolveUserId(supabase, {
          userId: data.metadata?.user_id,
          customerCode: data.customer?.customer_code,
          email: data.customer?.email,
        });
        if (!userId) {
          console.warn("charge.success: could not resolve user", data.reference);
          break;
        }

        const planId = data.metadata?.plan_id
          ? String(data.metadata.plan_id).toLowerCase()
          : planIdFromCode(data.plan?.plan_code);

        await upsertSubscription(supabase, userId, {
          plan: planId,
          status: "active",
          paystack_customer_code: data.customer?.customer_code ?? null,
          paystack_subscription_code: data.subscription?.subscription_code ?? null,
          current_period_end: data.next_payment_date ?? data.subscription?.next_payment_date ?? null,
        });
        break;
      }

      case "subscription.create": {
        const userId = await resolveUserId(supabase, {
          customerCode: data.customer?.customer_code,
          email: data.customer?.email,
        });
        if (userId) {
          await upsertSubscription(supabase, userId, {
            plan: planIdFromCode(data.plan?.plan_code),
            status: "active",
            paystack_customer_code: data.customer?.customer_code ?? null,
            paystack_subscription_code: data.subscription_code ?? null,
            current_period_end: data.next_payment_date ?? null,
          });
        }
        break;
      }

      case "subscription.disable":
      case "subscription.not_renew": {
        const { data: sub } = await supabase
          .from("subscriptions")
          .select("user_id")
          .eq("paystack_subscription_code", data.subscription_code)
          .maybeSingle();
        if (sub?.user_id) {
          await supabase
            .from("subscriptions")
            .update({ status: "cancelled", updated_at: new Date().toISOString() })
            .eq("user_id", sub.user_id);
        }
        break;
      }

      case "invoice.payment_failed":
      case "charge.failed": {
        const userId = await resolveUserId(supabase, {
          customerCode: data.customer?.customer_code,
          email: data.customer?.email,
        });
        if (userId) {
          await supabase
            .from("subscriptions")
            .update({ status: "past_due", updated_at: new Date().toISOString() })
            .eq("user_id", userId);
        }
        break;
      }

      default:
        console.log("Unhandled Paystack event:", event.event);
    }

    return NextResponse.json({ status: "received" }, { status: 200 });
  } catch (error) {
    console.error("Webhook error:", error);
    // Return 200 for parse/processing issues we don't want retried forever,
    // but 500 for unexpected failures so Paystack retries.
    return NextResponse.json({ message: "Error processing webhook" }, { status: 500 });
  }
}
