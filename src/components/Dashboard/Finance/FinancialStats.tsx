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
      trend: "increase", // You can calculate trend if you have previous month data
      trendValue: "+0%", // Placeholder
      bgClass: "text-[#c6f56f] bg-[#c6f56f]/15",
      trendClass: "text-[#c6f56f] border-[#2a333e] bg-[#1f252f]",
    },
    {
      title: "Total Expenses",
      value: formatCurrency(stats.totalExpenses),
      icon: "account_balance_wallet",
      trend: "decrease",
      trendValue: "-0%",
      bgClass: "text-[#a585ff] bg-[#a585ff]/15",
      trendClass: "text-[#c6f56f] border-[#2a333e] bg-[#1f252f]",
    },
    {
      title: "Tax Deductibles",
      value: formatCurrency(stats.deductibleTotal),
      icon: "savings",
      trend: "increase",
      trendValue: "+0%",
      bgClass: "text-[#f9eb57] bg-[#f9eb57]/15",
      trendClass: "text-[#c6f56f] border-[#2a333e] bg-[#1f252f]",
    },
    {
      title: "Est. Tax Saved",
      value: formatCurrency(stats.estTaxSaved),
      icon: "verified",
      trend: "increase",
      trendValue: "15%",
      bgClass: "text-[#83e7ee] bg-[#83e7ee]/15",
      trendClass: "text-[#83e7ee] border-[#2a333e] bg-[#1f252f]",
    },
  ];

  return (
    <>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-[25px] mb-[25px]">
        {statsData.map((stat, index) => (
          <div
            key={index}
            className="bg-[#181d26] border border-[#2a333e] rounded-xl p-5 transition-colors hover:border-[#a585ff]/30"
          >
            <div className="flex justify-between items-start">
              <div>
                <span className="block text-gray-500 dark:text-gray-400 text-sm font-medium">
                  {stat.title}
                </span>
                <h5 className="!mb-0 !mt-[5px] !text-[24px] font-bold text-black dark:text-white">
                  {stat.value}
                </h5>
              </div>
              <div
                className={`flex h-11 w-11 items-center justify-center rounded-xl ${stat.bgClass}`}
              >
                <i className="material-symbols-outlined !text-[24px]">{stat.icon}</i>
              </div>
            </div>
            
            {/* Trend UI kept but values are placeholders for now */}
            <div className="mt-[15px] flex items-center gap-[10px] opacity-50">
              <span
                className={`inline-block px-[8px] py-[2px] border text-xs font-medium rounded-full ${stat.trendClass}`}
              >
                {stat.trendValue}
              </span>
              <span className="block text-xs text-gray-500">vs last month</span>
            </div>
          </div>
        ))}
      </div>
    </>
  );
};

export default FinancialStats;
