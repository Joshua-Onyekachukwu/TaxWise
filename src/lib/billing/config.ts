// Billing configuration and Types

export type SubscriptionPlan = {
  id: string;
  name: string;
  price: number; // in kobo
  currency: string;
  features: string[];
  paystackPlanCode?: string; // e.g. PLN_xxxx
};

// Keep ids/prices in sync with src/lib/plans.ts (display source of truth).
export const BILLING_PLANS: Record<string, SubscriptionPlan> = {
  FREE: {
    id: 'free',
    name: 'Free',
    price: 0,
    currency: 'NGN',
    features: [
      '3 uploads/month',
      'Manual categorization',
      'Basic summary report',
      'Standard support'
    ]
  },
  PRO: {
    id: 'pro',
    name: 'Pro',
    price: 300000, // 3,000 NGN / month
    currency: 'NGN',
    features: [
      'Unlimited uploads',
      'AI categorization & deductibles',
      'Receipts & full tax reports',
      'Shareable report links',
      'Priority support'
    ],
    paystackPlanCode: 'PLN_PRO_TIER_01' 
  },
  BUSINESS: {
    id: 'business',
    name: 'Business',
    price: 1500000, // 15,000 NGN / month
    currency: 'NGN',
    features: [
      'Everything in Pro',
      'Multi-client workspaces',
      'Priority support',
      'Early access to new features'
    ]
  }
};

export const BILLING_CONFIG = {
  isEnabled: process.env.NEXT_PUBLIC_BILLING_ENABLED === 'true',
  paystackPublicKey: process.env.NEXT_PUBLIC_PAYSTACK_PUBLIC_KEY || 'pk_test_placeholder',
};
