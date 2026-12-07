"use client";

import React from "react";
import Link from "next/link";
import { PLANS } from "@/lib/plans";
import { formatMoney } from "@/lib/format";

// TypeScript interface for pricing plan card
interface PricingPlanCard {
  id: string;
  tag: string;
  price: string;
  period: string;
  description: string;
  features: string[];
  buttonText: string;
  buttonHref: string;
  popular?: boolean; // To highlight a popular plan
}

interface PricingData {
  sectionTitle: {
    tag: string;
    title: string;
    description: string;
  };
  plans: PricingPlanCard[];
}

// Plan names/prices/features come from src/lib/plans.ts so the landing page
// and the dashboard billing page always stay in sync.
const pricingData: PricingData = {
  sectionTitle: {
    tag: "Simple Pricing",
    title: "Choose the Plan That Fits You",
    description:
      "Whether you file once a year or track expenses monthly, we have a plan for you.",
  },
  plans: PLANS.map((plan) => ({
    id: plan.id,
    tag: plan.tag,
    price: formatMoney(plan.priceNgn, "NGN"),
    period:
      plan.interval === "forever"
        ? "/forever"
        : plan.yearlyPriceNgn
          ? `/month · or ${formatMoney(plan.yearlyPriceNgn, "NGN")}/yr`
          : "/month",
    description: plan.description,
    features: plan.features,
    buttonText:
      plan.id === "free"
        ? "Start for Free"
        : plan.id === "pro"
          ? "Go Pro"
          : "Go Business",
    buttonHref: "/auth/sign-up",
    popular: plan.popular,
  })),
};

const PricingPlans: React.FC = () => {
  return (
    <>
      <div className="border-t border-[#2a333e]/60 bg-[#0f1217] py-24 md:py-32">
        <div className="mx-auto max-w-[1290px] px-5">
          {/* Section Header */}
          <div className="mb-[30px] md:mb-[40px] lg:mb-[50px] xl:mb-[60px] 2xl:mb-[70px] text-center mx-auto md:max-w-[475px]">
            <span className="mb-5 inline-flex items-center rounded-full border border-[#2a333e] bg-[#1f252f] px-4 py-1.5 text-xs font-medium text-[#c3b1ff]">
              {pricingData.sectionTitle.tag}
            </span>
            <h2 className="!text-3xl md:!text-5xl !font-semibold !leading-[1.1] !tracking-tight !text-white !mb-[16px]">
              {pricingData.sectionTitle.title}
            </h2>
            <p className="text-base leading-relaxed text-[#b5b5b9]">
              {pricingData.sectionTitle.description}
            </p>
          </div>

          {/* Pricing Cards */}
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {pricingData.plans.map((plan) => (
              <div
                key={plan.id}
                className={`relative flex flex-col rounded-2xl border p-8 transition-all duration-300 ${
                  plan.popular
                    ? "border-[#864ffe]/60 bg-gradient-to-b from-[#864ffe]/15 to-[#181d26] shadow-[0_0_50px_rgba(134,79,254,0.15)]"
                    : "border-[#2a333e] bg-[#181d26] hover:border-[#a585ff]/40"
                }`}
              >
                {plan.popular && (
                  <span className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full bg-[#864ffe] px-4 py-1 text-xs font-semibold text-white shadow-lg">
                    Most Popular
                  </span>
                )}

                <div className="flex items-center justify-between">
                  <span className={`text-sm font-semibold uppercase tracking-wider ${plan.popular ? 'text-[#c3b1ff]' : 'text-[#8b95a7]'}`}>
                    {plan.tag}
                  </span>
                </div>

                <div className="mt-6 mb-2">
                  <h3 className="!text-4xl !font-semibold !text-white !mb-0 !leading-none tracking-tight">
                    {plan.price}
                    <span className="ml-1 text-base font-normal text-[#8b95a7]">
                      {plan.period}
                    </span>
                  </h3>
                </div>

                <p className="mb-8 text-sm leading-relaxed text-[#b5b5b9]">
                  {plan.description}
                </p>

                <div className="mb-8 flex-1">
                  {plan.features.map((feature, index) => (
                    <div
                      key={index}
                      className="mb-3 flex items-center gap-3 text-sm text-[#eaeceb] last:mb-0"
                    >
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#864ffe]/15 text-[#a585ff]">
                        <i className="ri-check-line text-sm"></i>
                      </span>
                      {feature}
                    </div>
                  ))}
                </div>

                <Link
                  href={plan.buttonHref}
                  className={`block w-full rounded-full py-3.5 text-center text-sm font-semibold transition-all duration-300 ${
                    plan.popular
                      ? "bg-[#864ffe] text-white shadow-[0_8px_30px_rgba(134,79,254,0.35)] hover:bg-[#7c31f6]"
                      : "border border-[#2a333e] bg-[#1f252f] text-white hover:border-[#a585ff]/50 hover:bg-[#252d3a]"
                  }`}
                >
                  {plan.buttonText}
                </Link>
              </div>
            ))}
          </div>
        </div>
      </div>
    </>
  );
};

export default PricingPlans;
