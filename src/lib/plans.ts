// Single source of truth for plan names, pricing and marketing copy.
// Used by the landing-page pricing section AND the dashboard billing page.
// Prices are in NGN (Paystack currently bills NGN only).

export type PlanId = "free" | "pro" | "business";

export interface Plan {
  id: PlanId;
  /** Display name, e.g. "Pro" */
  name: string;
  /** Short tag shown on cards, e.g. "Free" */
  tag: string;
  /** Monthly price in NGN (0 for free) */
  priceNgn: number;
  /** Optional annual price in NGN */
  yearlyPriceNgn?: number;
  /** Billing interval of `priceNgn` */
  interval: "month" | "forever";
  description: string;
  features: string[];
  popular?: boolean;
}

export const PLANS: Plan[] = [
  {
    id: "free",
    name: "Free",
    tag: "Free",
    priceNgn: 0,
    interval: "forever",
    description: "Perfect for getting started.",
    features: [
      "3 uploads per month",
      "Manual transaction categorization",
      "Basic income & expense summary",
      "In-app analysis dashboard",
    ],
  },
  {
    id: "pro",
    name: "Pro",
    tag: "Pro",
    priceNgn: 3000,
    yearlyPriceNgn: 30000,
    interval: "month",
    description: "For freelancers who file regularly.",
    features: [
      "Unlimited uploads",
      "AI categorization & deductibles",
      "Receipts & full tax reports",
      "Shareable report links",
      "Priority support",
    ],
    popular: true,
  },
  {
    id: "business",
    name: "Business",
    tag: "Business",
    priceNgn: 15000,
    interval: "month",
    description: "For accountants & multi-client practices.",
    features: [
      "Everything in Pro",
      "Multi-client workspaces (coming soon)",
      "Priority support",
      "Early access to new features",
    ],
  },
];

export const PLAN_BY_ID: Record<PlanId, Plan> = PLANS.reduce(
  (acc, plan) => {
    acc[plan.id] = plan;
    return acc;
  },
  {} as Record<PlanId, Plan>
);

export function isPlanId(value: string | null | undefined): value is PlanId {
  return value === "free" || value === "pro" || value === "business";
}
