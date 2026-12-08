"use client";

import React, { Suspense, useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useSearchParams } from "next/navigation";
import dynamic from "next/dynamic";
import { ApexOptions } from "apexcharts";
import { TaxDisclaimerLine } from "@/components/Common/TaxDisclaimer";
import { formatMoney } from "@/lib/format";
import { useCurrency } from "@/lib/use-currency";

const Chart = dynamic(() => import("react-apexcharts"), { ssr: false });

const AnalysisContent: React.FC = () => {
  const searchParams = useSearchParams();
  const uploadId = searchParams.get("uploadId");
  const [loading, setLoading] = useState(true);
  const [transactions, setTransactions] = useState<any[]>([]);
  const [monthlyData, setMonthlyData] = useState<{ income: number[], expense: number[], net: number[], categories: string[] }>({ income: [], expense: [], net: [], categories: [] });
  
  const supabase = createClient();
  const { currency } = useCurrency();

  useEffect(() => {
    const controller = new AbortController();

    const fetchData = async () => {
      const { data: { session } } = await supabase.auth.getSession(); const user = session?.user;
      if (!user) return;

      let query = supabase
        .from("transactions")
        .select("*, categories(name)")
        .eq("user_id", user.id)
        .order("date", { ascending: true });

      if (uploadId) {
        query = query.eq("upload_id", uploadId);
      }

      const { data, error } = await query.abortSignal(controller.signal);

      if (!error && data) {
        setTransactions(data);
        processChartData(data);
      }
      if (!controller.signal.aborted) {
        setLoading(false);
      }
    };

    fetchData();

    return () => {
        controller.abort();
    };
  }, [supabase, uploadId]);

  const processChartData = (data: any[]) => {
    // Group by Month
    const monthlyStats: Record<string, { income: number, expense: number, net: number }> = {};
    const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

    data.forEach(tx => {
        const date = new Date(tx.date);
        const monthIndex = date.getMonth();
        const monthName = months[monthIndex];
        
        // Use "MMM YY"
        const label = `${monthName} ${date.getFullYear().toString().slice(2)}`;

        if (!monthlyStats[label]) monthlyStats[label] = { income: 0, expense: 0, net: 0 };
        
        if (tx.type === 'income') {
            monthlyStats[label].income += Number(tx.amount);
        } else {
            monthlyStats[label].expense += Number(tx.amount);
        }
        monthlyStats[label].net = monthlyStats[label].income - monthlyStats[label].expense;
    });

    // Sort labels chronologically
    const sortedLabels = Object.keys(monthlyStats).sort((a, b) => {
        const [mA, yA] = a.split(' ');
        const [mB, yB] = b.split(' ');
        const dateA = new Date(`20${yA}-${mA}-01`);
        const dateB = new Date(`20${yB}-${mB}-01`);
        return dateA.getTime() - dateB.getTime();
    });

    const incomeSeries = sortedLabels.map(l => monthlyStats[l].income);
    const expenseSeries = sortedLabels.map(l => monthlyStats[l].expense);
    const netSeries = sortedLabels.map(l => monthlyStats[l].net);

    setMonthlyData({ categories: sortedLabels, income: incomeSeries, expense: expenseSeries, net: netSeries });
  };

  const chartOptions: ApexOptions = {
    theme: { mode: "dark" },
    chart: { type: 'line', stacked: false, toolbar: { show: false } },
    colors: ["#c6f56f", "#fd5812", "#864ffe"],
    dataLabels: { enabled: false },
    stroke: { width: [0, 0, 3], curve: 'smooth' },
    xaxis: { categories: monthlyData.categories },
    yaxis: { labels: { formatter: (val) => formatMoney(val / 1000, currency) + "k" } },
    tooltip: { y: { formatter: (val) => formatMoney(val, currency) } },
    plotOptions: { bar: { borderRadius: 4, columnWidth: '45%' } },
    legend: { position: 'top' }
  };

  const series = [
    { name: 'Income', type: 'column', data: monthlyData.income },
    { name: 'Expenses', type: 'column', data: monthlyData.expense },
    { name: 'Net Income', type: 'line', data: monthlyData.net }
  ];

  const topExpenses = transactions
    .filter(t => t.type === 'expense')
    .sort((a, b) => Number(b.amount) - Number(a.amount))
    .slice(0, 5);
  const topIncome = transactions
    .filter(t => t.type === 'income')
    .sort((a, b) => Number(b.amount) - Number(a.amount))
    .slice(0, 5);

  if (loading) return <div className="flex items-center justify-center min-h-[400px]"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-500"></div></div>;

  return (
    <div className="rounded-2xl border border-[#2a333e] bg-[#181d26] p-6 md:p-8 min-h-[calc(100vh-140px)]">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-[25px]">
        <div>
          <h2 className="text-xl font-bold text-black dark:text-white">
            {uploadId ? "Analysis Result" : "Financial Analysis"}
          </h2>
          <p className="text-sm text-gray-500 mt-1">Cash-flow trends and your largest transactions.</p>
        </div>
        {uploadId && (
            <a href="/dashboard/analysis" className="text-sm font-medium text-[#a585ff] hover:text-[#864ffe] transition-colors">
                View All History →
            </a>
        )}
      </div>

      {/* Tax Readiness Callout */}
      <div className="mb-[30px] rounded-2xl p-[25px] md:p-[30px] text-white relative overflow-hidden"
        style={{ background: "linear-gradient(120deg, #4a1599 0%, #864ffe 60%, #6d1fe2 100%)" }}>
        <div className="absolute top-0 right-0 w-[280px] h-[280px] bg-white opacity-5 rounded-full blur-3xl -translate-y-1/2 translate-x-1/3 pointer-events-none"></div>
        <div className="relative flex flex-col md:flex-row items-start md:items-center justify-between gap-5">
          <div>
            <h3 className="text-xl font-bold mb-[6px] flex items-center gap-2">
              <span className="material-symbols-outlined !text-[24px]">verified_user</span>
              Tax Readiness Check
            </h3>
            <p className="opacity-90 max-w-[520px] text-sm leading-relaxed">
               You have analyzed your cash flow. Now let's see how much you can save.
               We've identified potential deductions that could reduce your tax liability.
            </p>
          </div>
          <a 
            href="/dashboard/reports" 
            className="shrink-0 bg-white text-[#4a1599] py-[11px] px-[26px] rounded-full font-bold text-sm hover:bg-purple-50 transition-all shadow-md"
          >
            View Tax Report
          </a>
        </div>
      </div>

      {/* Monthly Trend Chart */}
      <div className="mb-[30px] bg-[#181d26] border border-[#2a333e] rounded-2xl p-[20px] md:p-[25px]">
        <div className="mb-[15px]">
          <h3 className="text-lg font-semibold text-black dark:text-white">Monthly Cash Flow</h3>
          <p className="text-xs text-gray-500 mt-0.5">Income, expenses and net position by month</p>
        </div>
        {monthlyData.categories.length > 0 ? (
            <Chart options={chartOptions} series={series} type="bar" height={350} />
        ) : (
            <div className="py-10 flex flex-col items-center justify-center text-gray-400">
                <span className="material-symbols-outlined !text-4xl mb-2">show_chart</span>
                <p>No data available for charts yet.</p>
                <p className="text-xs mt-1">Upload a bank statement to see your monthly cash flow.</p>
            </div>
        )}
      </div>

      {/* Top Merchants / Descriptions */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-[25px]">
        <div className="bg-[#181d26] border border-[#2a333e] rounded-2xl overflow-hidden">
            <div className="px-[20px] md:px-[25px] pt-[20px] pb-[12px]">
              <h3 className="text-lg font-semibold text-black dark:text-white">Largest Expenses</h3>
              <p className="text-xs text-gray-500 mt-0.5">Your biggest outflows in this period</p>
            </div>
            <table className="w-full text-left text-sm">
                    <thead className="bg-[#1f252f]">
                        <tr>
                            <th className="px-[20px] md:px-[25px] py-3 text-xs font-semibold text-gray-500 uppercase">Description</th>
                            <th className="px-[20px] md:px-[25px] py-3 text-xs font-semibold text-gray-500 uppercase text-right">Amount</th>
                        </tr>
                    </thead>
                    <tbody>
                        {topExpenses.length === 0 ? (
                            <tr>
                                <td colSpan={2} className="p-6 text-center text-gray-400 text-sm">
                                    No expenses found.
                                </td>
                            </tr>
                        ) : (
                            topExpenses.map(tx => (
                            <tr key={tx.id} className="border-b border-[#2a333e] last:border-0 hover:bg-[#1f252f]/50 transition-colors">
                                <td className="px-[20px] md:px-[25px] py-3 truncate max-w-[200px] text-white">{tx.description}</td>
                                <td className="px-[20px] md:px-[25px] py-3 text-right font-semibold text-[#fd5812]">{formatMoney(Number(tx.amount), currency)}</td>
                            </tr>
                        )))}
                    </tbody>
                </table>
        </div>

        <div className="bg-[#181d26] border border-[#2a333e] rounded-2xl overflow-hidden">
            <div className="px-[20px] md:px-[25px] pt-[20px] pb-[12px]">
              <h3 className="text-lg font-semibold text-black dark:text-white">Income Sources</h3>
              <p className="text-xs text-gray-500 mt-0.5">Where your money came from</p>
            </div>
            <table className="w-full text-left text-sm">
                    <thead className="bg-[#1f252f]">
                        <tr>
                            <th className="px-[20px] md:px-[25px] py-3 text-xs font-semibold text-gray-500 uppercase">Source</th>
                            <th className="px-[20px] md:px-[25px] py-3 text-xs font-semibold text-gray-500 uppercase text-right">Amount</th>
                        </tr>
                    </thead>
                    <tbody>
                        {topIncome.length === 0 ? (
                            <tr>
                                <td colSpan={2} className="p-6 text-center text-gray-400 text-sm">
                                    No income found.
                                </td>
                            </tr>
                        ) : (
                            topIncome.map(tx => (
                            <tr key={tx.id} className="border-b border-[#2a333e] last:border-0 hover:bg-[#1f252f]/50 transition-colors">
                                <td className="px-[20px] md:px-[25px] py-3 truncate max-w-[200px] text-white">{tx.description}</td>
                                <td className="px-[20px] md:px-[25px] py-3 text-right font-semibold text-[#c6f56f]">{formatMoney(Number(tx.amount), currency)}</td>
                            </tr>
                        )))}
                    </tbody>
                </table>
        </div>
      </div>

      <TaxDisclaimerLine className="mt-[30px]" />
    </div>
  );
};

const AnalysisPage: React.FC = () => {
  return (
    <Suspense fallback={<div className="flex items-center justify-center min-h-[400px]"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-500"></div></div>}>
      <AnalysisContent />
    </Suspense>
  );
};

export default AnalysisPage;
