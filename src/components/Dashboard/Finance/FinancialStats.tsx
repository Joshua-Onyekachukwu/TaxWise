"use client";

import React from "react";
import { useFormatMoney } from "@/lib/use-currency";

interface FinancialStatsProps {
  stats: {
    totalIncome: number;
    totalExpenses: number;
    deductibleTotal: number;
    estTaxSaved: number;
  };
}

const FinancialStats: React.FC<FinancialStatsProps> = ({ stats }) => {
  const formatCurrency = useFormatMoney();

  const statsData = [
    {
      title: "Total Income",
      value: formatCurrency(stats.totalIncome),
      icon: "attach_money",
      bgClass: "text-[#c6f56f] bg-[#c6f56f]/15",
    },
    {
      title: "Total Expenses",
      value: formatCurrency(stats.totalExpenses),
      icon: "account_balance_wallet",
      bgClass: "text-[#a585ff] bg-[#a585ff]/15",
    },
    {
      title: "Tax Deductibles",
      value: formatCurrency(stats.deductibleTotal),
      icon: "savings",
      bgClass: "text-[#f9eb57] bg-[#f9eb57]/15",
    },
    {
      title: "Est. Tax Saved",
      value: formatCurrency(stats.estTaxSaved),
      icon: "verified",
      bgClass: "text-[#83e7ee] bg-[#83e7ee]/15",
    },
  ];

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-[20px] md:gap-[25px] mb-[25px]">
      {statsData.map((stat, index) => (
        <div
          key={index}
          className="bg-[#181d26] border border-[#2a333e] rounded-2xl p-5 transition-all hover:border-[#a585ff]/40 hover:-translate-y-[2px]"
        >
          <div className="flex justify-between items-start gap-3">
            <div className="min-w-0">
              <span className="block text-gray-500 dark:text-gray-400 text-sm font-medium truncate">
                {stat.title}
              </span>
              <h5 className="!mb-0 !mt-[6px] !text-[22px] md:!text-[24px] font-bold text-black dark:text-white truncate">
                {stat.value}
              </h5>
            </div>
            <div
              className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${stat.bgClass}`}
            >
              <i className="material-symbols-outlined !text-[24px]">{stat.icon}</i>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
};

export default FinancialStats;
