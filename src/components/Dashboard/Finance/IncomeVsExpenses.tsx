"use client";

import React, { useEffect, useState } from "react";
import { ApexOptions } from "apexcharts";
import dynamic from "next/dynamic";
import { formatMoney } from "@/lib/format";
import { useCurrency } from "@/lib/use-currency";

const Chart = dynamic(() => import("react-apexcharts"), { ssr: false });

interface IncomeVsExpensesProps {
  data: { date: string; income: number; expense: number }[];
}

const IncomeVsExpenses: React.FC<IncomeVsExpensesProps> = ({ data }) => {
  const [isChartLoaded, setChartLoaded] = useState(false);
  const { currency } = useCurrency();

  useEffect(() => {
    setChartLoaded(true);
  }, []);

  const categories = data.map(d => {
      // Format date YYYY-MM to "Jan", "Feb" etc
      const date = new Date(d.date + "-01");
      return date.toLocaleDateString('en-US', { month: 'short' });
  });
  
  const incomeSeries = data.map(d => d.income);
  const expenseSeries = data.map(d => d.expense);

  const series = [
    {
      name: "Income",
      data: incomeSeries,
    },
    {
      name: "Expenses",
      data: expenseSeries,
    },
  ];

  const options: ApexOptions = {
    theme: { mode: "dark" },
    chart: {
      toolbar: {
        show: false,
      },
    },
    colors: ["#c6f56f", "#fd5812"], // Lime for Income, Orange for Expenses
    plotOptions: {
      bar: {
        columnWidth: "30%",
        borderRadius: 6,
      },
    },
    grid: {
      show: true,
      borderColor: "#2a333e",
      strokeDashArray: 4,
    },
    dataLabels: {
      enabled: false,
    },
    xaxis: {
      categories: categories,
      axisTicks: {
        show: false,
      },
      axisBorder: {
        show: false,
      },
      labels: {
        show: true,
        style: {
          colors: "#8b95a7",
          fontSize: "12px",
        },
      },
    },
    yaxis: {
      labels: {
        formatter: (val) => {
            if (val >= 1000000) return formatMoney(val / 1000000, currency) + "M";
            if (val >= 1000) return formatMoney(val / 1000, currency) + "k";
            return formatMoney(val, currency);
        },
        style: {
          colors: "#8b95a7",
          fontSize: "12px",
        },
      },
    },
    tooltip: {
      y: {
        formatter: function (val) {
          return formatMoney(val, currency);
        },
      },
    },
    legend: {
      show: false,
    },
  };

  return (
    <div className="bg-[#181d26] p-[20px] md:p-[25px] rounded-2xl border border-[#2a333e] h-full">
      <div className="flex items-center justify-between mb-[20px]">
        <div>
          <h5 className="text-lg font-bold text-black dark:text-white !mb-0">
            Income vs Expenses
          </h5>
          <p className="text-xs text-gray-500 mt-1">Monthly cash flow across your uploaded statements</p>
        </div>
        <div className="flex items-center gap-4 text-xs text-gray-400">
          <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-[#c6f56f]" />Income</span>
          <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-[#fd5812]" />Expenses</span>
        </div>
      </div>
      
      <div className="-ml-[15px]">
        {isChartLoaded && data.length > 0 ? (
          <Chart
            options={options}
            series={series}
            type="bar"
            height={300}
            width={"100%"}
          />
        ) : (
            <div className="h-[300px] flex flex-col items-center justify-center text-gray-400">
                <span className="material-symbols-outlined !text-4xl mb-2 text-[#a585ff]">show_chart</span>
                <span className="text-sm">No trend data available</span>
                <span className="text-xs text-gray-500 mt-1">Upload a statement to see your cash flow.</span>
            </div>
        )}
      </div>
    </div>
  );
};

export default IncomeVsExpenses;
