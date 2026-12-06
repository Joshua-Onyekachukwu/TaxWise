'use server';

import { createClient } from "@/lib/supabase/server";
import { estimateSelfEmployedTax } from "@/lib/tax/nigeria";

export async function getDashboardStats(accountId?: string) {
  const supabase = await createClient();
  const { data: { session } } = await supabase.auth.getSession();
  const user = session?.user;

  if (!user) {
    // If running on server component, throwing error crashes the page.
    // Return empty state or redirect.
    return {
      hasData: false,
      stats: { totalIncome: 0, totalExpenses: 0, deductibleTotal: 0, estTaxSaved: 0 },
      deductibleSeries: [0, 0, 0],
      recentTransactions: [],
      spendingOverview: [],
      incomeVsExpense: []
    };
  }

  // 1. Fetch pre-computed summaries
  let summaryQuery = supabase
    .from("upload_summaries")
    .select("*, uploads!inner(bank_account_id)")
    .eq("user_id", user.id);

  if (accountId) {
    summaryQuery = summaryQuery.eq("uploads.bank_account_id", accountId);
  }

  const { data: summaries } = await summaryQuery;

  if (!summaries || summaries.length === 0) {
      return {
          hasData: false,
          stats: { totalIncome: 0, totalExpenses: 0, deductibleTotal: 0, estTaxSaved: 0 },
          deductibleSeries: [0, 0, 0],
          recentTransactions: [],
          spendingOverview: [],
          incomeVsExpense: []
      };
  }

  // Aggregate summaries
  const aggregatedSummary = summaries.reduce((acc, summary) => {
    acc.totalIncome += summary.income_total || 0;
    acc.totalExpenses += summary.expense_total || 0;
    acc.deductibleTotal += summary.deductible_total || 0;
    // ... aggregate other fields as needed
    return acc;
  }, { totalIncome: 0, totalExpenses: 0, deductibleTotal: 0 });

  // Real tax-engine estimate: PIT with deductible expenses vs without.
  // Falls back to 0 when there's no income to tax.
  const estTaxSaved = aggregatedSummary.totalIncome > 0
    ? Math.max(0,
        estimateSelfEmployedTax(aggregatedSummary.totalIncome, 0).annualTax -
        estimateSelfEmployedTax(aggregatedSummary.totalIncome, aggregatedSummary.deductibleTotal).annualTax
      )
    : 0;

  // Merge chart data across ALL summaries (was: only first upload)
  const monthMap = new Map<string, { income: number; expense: number }>();
  const merchantMap = new Map<string, number>();
  const breakdown = { deductible: 0, personal: 0, review: 0 };

  for (const s of summaries) {
    const byMonth = (s.by_month || {}) as Record<string, { income: number; expense: number }>;
    for (const [month, v] of Object.entries(byMonth)) {
      const cur = monthMap.get(month) || { income: 0, expense: 0 };
      cur.income += v.income || 0;
      cur.expense += v.expense || 0;
      monthMap.set(month, cur);
    }

    const merchants = (s.top_merchants || []) as { name: string; amount: number }[];
    for (const m of merchants) {
      merchantMap.set(m.name, (merchantMap.get(m.name) || 0) + (m.amount || 0));
    }

    const bd = (s.deductible_breakdown || {}) as Record<string, number>;
    breakdown.deductible += bd.deductible || 0;
    breakdown.personal += bd.personal || 0;
    breakdown.review += bd.review || 0;
  }

  const breakdownTotal = breakdown.deductible + breakdown.personal + breakdown.review;
  const deductibleSeries = breakdownTotal > 0
    ? [
        Math.round((breakdown.deductible / breakdownTotal) * 100),
        Math.round((breakdown.personal / breakdownTotal) * 100),
        Math.round((breakdown.review / breakdownTotal) * 100),
      ]
    : [0, 0, 0];

  const spendingOverview = [...merchantMap.entries()]
    .map(([label, value]) => ({ label, value }))
    .sort((a, b) => b.value - a.value)
    .slice(0, 5);

  const incomeVsExpense = [...monthMap.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, v]) => ({ date, income: v.income, expense: v.expense }));

  const recentTransactions = summaries[0]?.largest_transactions
    ? [...((summaries[0].largest_transactions as any).income || []), ...((summaries[0].largest_transactions as any).expense || [])]
    : [];

  return {
    hasData: true,
    stats: {
      totalIncome: aggregatedSummary.totalIncome,
      totalExpenses: aggregatedSummary.totalExpenses,
      deductibleTotal: aggregatedSummary.deductibleTotal,
      estTaxSaved
    },
    deductibleSeries,
    recentTransactions: recentTransactions?.map((tx: any) => ({
      ...tx,
      categories: Array.isArray(tx.categories) ? tx.categories[0] : tx.categories
    })) || [],
    spendingOverview,
    incomeVsExpense
  };
}
