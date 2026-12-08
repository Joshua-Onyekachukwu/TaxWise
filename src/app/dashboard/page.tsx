import React from "react";
import WelcomeBanner from "@/components/Dashboard/WelcomeBanner";
import FinancialStats from "@/components/Dashboard/Finance/FinancialStats";
import SpendingOverview from "@/components/Dashboard/Finance/SpendingOverview";
import RecentTransactions from "@/components/Dashboard/Finance/RecentTransactions";
import IncomeVsExpenses from "@/components/Dashboard/Finance/IncomeVsExpenses";
import DeductibleStatus from "@/components/Dashboard/Finance/DeductibleStatus";
import TaxDeadlineBanner from "@/components/Dashboard/TaxDeadlineBanner";
import ActiveEmptyState from "@/components/Dashboard/ActiveEmptyState";
import QuickActions from "@/components/Dashboard/QuickActions";
import { getDashboardStats } from "@/app/actions/dashboard";

export default async function Dashboard({ searchParams }: { searchParams: Promise<{ accountId?: string }> }) {
  const params = await searchParams;
  const data = await getDashboardStats(params.accountId);

  if (!data.hasData) {
    return <ActiveEmptyState />;
  }

  return (
    <>
      {/* 1. Welcome Banner + deadline notice */}
      <WelcomeBanner />
      <TaxDeadlineBanner />

      {/* 2. Stat cards */}
      <FinancialStats stats={data.stats} />

      {/* 3. Cash-flow chart (full width) */}
      <div className="mb-[30px]">
        <IncomeVsExpenses data={data.incomeVsExpense} />
      </div>

      {/* 4. Recent activity + tax position */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-[30px] mb-[30px]">
        <div className="xl:col-span-2">
          <RecentTransactions />
        </div>
        <div className="xl:col-span-1">
          <DeductibleStatus series={data.deductibleSeries} savedAmount={data.stats.estTaxSaved} />
        </div>
      </div>

      {/* 5. Spending breakdown + quick actions */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-[30px]">
        <div className="xl:col-span-1">
          <SpendingOverview data={data.spendingOverview} />
        </div>
        <div className="xl:col-span-2">
          <QuickActions />
        </div>
      </div>
    </>
  );
}
