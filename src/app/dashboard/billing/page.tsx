import React from "react";
import { createClient } from "@/lib/supabase/server";
import { formatMoney } from "@/lib/format";
import { PLANS, PLAN_BY_ID, isPlanId, type PlanId } from "@/lib/plans";
import SubscribeButton from "@/components/Dashboard/Billing/SubscribeButton";

export const dynamic = "force-dynamic";

const SUBSCRIPTION_STATUSES = ["active", "pending", "past_due", "cancelled"] as const;
type SubscriptionStatus = (typeof SUBSCRIPTION_STATUSES)[number];

interface SubscriptionRow {
  plan: string;
  status: string;
  current_period_end: string | null;
}

function statusLabel(status: string): string {
  switch (status) {
    case "past_due":
      return "Past due";
    case "pending":
      return "Pending";
    case "cancelled":
      return "Cancelled";
    default:
      return "Active";
  }
}

export default async function BillingPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  let subscription: SubscriptionRow | null = null;
  let currencyCode = "NGN";

  if (user) {
    const [{ data: sub }, { data: profile }] = await Promise.all([
      supabase
        .from("subscriptions")
        .select("plan, status, current_period_end")
        .eq("user_id", user.id)
        .maybeSingle(),
      supabase
        .from("profiles")
        .select("currency_code")
        .eq("user_id", user.id)
        .maybeSingle(),
    ]);
    subscription = (sub as SubscriptionRow | null) ?? null;
    currencyCode = (profile?.currency_code as string | undefined) || "NGN";
  }

  const rawPlanId = subscription?.plan;
  const currentPlanId: PlanId = isPlanId(rawPlanId) ? rawPlanId : "free";
  const currentPlan = PLAN_BY_ID[currentPlanId];
  const status = (subscription?.status ?? "active") as SubscriptionStatus;
  const isPaying =
    currentPlanId !== "free" && status !== "cancelled";
  const periodEnd = subscription?.current_period_end
    ? new Date(subscription.current_period_end).toLocaleDateString("en-NG", {
        year: "numeric",
        month: "long",
        day: "numeric",
      })
    : null;
  const isNgn = currencyCode.toUpperCase() === "NGN";

  return (
    <div className="rounded-2xl border border-[#2a333e] bg-[#181d26] p-6 md:p-8 min-h-[calc(100vh-140px)]">
      <div className="mb-[25px]">
        <h2 className="text-xl font-bold text-black dark:text-white">
          Billing &amp; Subscription
        </h2>
        <p className="text-sm text-gray-500 mt-1">
          Manage your Taxwise plan. Cancel anytime — access continues until
          the end of your billing period.
        </p>
      </div>

      {!isNgn && (
        <div className="mb-[25px] bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800 rounded-lg p-4 text-sm text-yellow-800 dark:text-yellow-200">
          Paystack billing currently supports NGN only. Prices below are shown
          in Nigerian Naira (your display currency is {currencyCode}).
        </div>
      )}

      {/* Current plan card */}
      <section className="mb-[35px]">
        <h3 className="text-lg font-semibold text-black dark:text-white mb-[15px] border-b border-[#2a333e] pb-[10px]">
          Current plan
        </h3>
        <div className="bg-gray-50 dark:bg-[#181d26]/50 border border-gray-200 dark:border-[#2a333e] rounded-lg p-6 max-w-[800px]">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="w-12 h-12 bg-purple-100 dark:bg-purple-900/30 rounded-full flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-purple-600 dark:text-purple-400">
                  credit_card
                </span>
              </div>
              <div>
                <h4 className="text-md font-medium text-gray-900 dark:text-white flex items-center gap-2">
                  {currentPlan.name} plan
                  {currentPlanId !== "free" && (
                    <span
                      className={`text-xs font-semibold uppercase px-2 py-0.5 rounded-full ${
                        status === "active"
                          ? "bg-[#c6f56f]/15 text-[#c6f56f] dark:bg-green-900/30 dark:text-green-400"
                          : status === "past_due"
                            ? "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400"
                            : "bg-gray-200 text-gray-600 dark:bg-gray-700 dark:text-gray-300"
                      }`}
                    >
                      {statusLabel(status)}
                    </span>
                  )}
                </h4>
                <p className="text-sm text-gray-500">
                  {currentPlanId === "free"
                    ? "You are on the Free plan. Upgrade for unlimited uploads and full tax reports."
                    : periodEnd
                      ? status === "cancelled"
                        ? `Access until ${periodEnd}`
                        : `Renews on ${periodEnd}`
                      : status === "cancelled"
                        ? "Subscription cancelled"
                        : "Subscription active"}
                </p>
              </div>
            </div>
          </div>

          {/* Manage subscription */}
          {isPaying && (
            <div className="mt-5 pt-5 border-t border-gray-200 dark:border-[#2a333e]">
              <h5 className="text-sm font-medium text-gray-900 dark:text-white mb-1">
                Manage subscription
              </h5>
              <p className="text-sm text-gray-500">
                To update your payment method or cancel, email{" "}
                <a
                  href="mailto:hello@taxwise.app?subject=Subscription%20management"
                  className="text-purple-600 dark:text-purple-400 underline"
                >
                  hello@taxwise.app
                </a>{" "}
                or use the link in your Paystack receipt. Cancel anytime —
                access continues until the end of your billing period.
              </p>
            </div>
          )}
        </div>
      </section>

      {/* Plan comparison */}
      <section>
        <h3 className="text-lg font-semibold text-black dark:text-white mb-[15px] border-b border-[#2a333e] pb-[10px]">
          Plans
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-[25px]">
          {PLANS.map((plan) => {
            const isCurrent = plan.id === currentPlanId;
            const isFree = plan.id === "free";
            return (
              <div
                key={plan.id}
                className={`relative rounded-2xl border p-6 md:p-7 transition-all duration-300 ${
                  plan.popular
                    ? "border-[#864ffe]/60 bg-gradient-to-b from-[#864ffe]/15 to-[#181d26] shadow-[0_0_40px_rgba(134,79,254,0.12)]"
                    : "border-[#2a333e] bg-[#181d26] hover:border-[#a585ff]/40"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span
                    className={`block font-medium md:text-md ${
                      plan.popular
                        ? "text-purple-600"
                        : "text-gray-600 dark:text-gray-400"
                    }`}
                  >
                    {plan.tag}
                  </span>
                  {plan.popular && (
                    <span className="inline-block bg-[#864ffe] text-white text-xs px-3 py-1 rounded-full font-semibold">
                      Most Popular
                    </span>
                  )}
                  {isCurrent && (
                    <span className="inline-block bg-[#c6f56f]/15 text-[#c6f56f] text-xs px-3 py-1 rounded-full font-semibold">
                      Current
                    </span>
                  )}
                </div>

                <div className="mt-[15px] md:mt-[20px] mb-[15px] md:mb-[25px]">
                  <h4 className="!text-3xl !font-semibold !text-white !mb-0 !leading-none tracking-tight">
                    {formatMoney(plan.priceNgn, "NGN")}
                    <span className="text-lg md:text-xl text-gray-500 font-normal">
                      {plan.interval === "forever" ? "/forever" : "/month"}
                    </span>
                  </h4>
                  {plan.yearlyPriceNgn && (
                    <p className="text-sm text-gray-500 mt-2">
                      or {formatMoney(plan.yearlyPriceNgn, "NGN")}/year
                    </p>
                  )}
                </div>

                <p className="text-sm leading-relaxed text-[#b5b5b9] mb-7">
                  {plan.description}
                </p>

                <div className="mb-[25px] md:mb-[35px]">
                  {plan.features.map((feature, index) => (
                    <div
                      key={index}
                      className="flex items-center gap-[10px] mb-[12px] last:mb-0 text-sm text-[#eaeceb]"
                    >
                      <span className="material-symbols-outlined text-purple-500 !text-[18px]">
                        check
                      </span>
                      {feature}
                    </div>
                  ))}
                </div>

                {isFree ? (
                  <button
                    type="button"
                    disabled
                    className="block w-full text-center font-medium md:text-base rounded-full py-3 px-6 bg-[#1f252f] text-[#5d6a7d] cursor-not-allowed"
                  >
                    {isCurrent ? "Current plan" : "Free plan"}
                  </button>
                ) : isCurrent ? (
                  <button
                    type="button"
                    disabled
                    className="block w-full text-center font-medium md:text-base rounded-full py-3 px-6 bg-[#c6f56f]/15 text-[#c6f56f] cursor-default"
                  >
                    Current plan
                  </button>
                ) : (
                  <SubscribeButton
                    planId={plan.id}
                    label={`Subscribe — ${formatMoney(plan.priceNgn, "NGN")}/mo`}
                    className={`block w-full text-center font-medium md:text-base rounded-full py-3 px-6 transition-all ${
                      plan.popular
                        ? "bg-[#864ffe] text-white hover:bg-[#7c31f6] shadow-[0_8px_24px_rgba(134,79,254,0.3)]"
                        : "border border-[#2a333e] bg-[#1f252f] text-white hover:border-[#a585ff]/50 hover:bg-[#252d3a]"
                    }`}
                  />
                )}
              </div>
            );
          })}
        </div>
        <p className="text-xs text-gray-400 mt-[15px]">
          All prices in Nigerian Naira (NGN). Paystack billing currently
          supports NGN only. Cancel anytime — access continues until period
          end.
        </p>
      </section>
    </div>
  );
}
