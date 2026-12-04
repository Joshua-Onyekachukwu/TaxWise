"use client";

import React, { useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { estimateSelfEmployedTax, taxOpportunities, quarterlyPayments } from "@/lib/tax/nigeria";

interface Tx {
  id: string;
  date: string;
  description: string;
  amount: number;
  type: "income" | "expense";
  is_deductible: boolean;
  category_id: string | null;
  categories?: { name: string } | null;
}

const today = new Date();
const yearStart = `${today.getFullYear()}-01-01`;
const todayStr = today.toISOString().split("T")[0];

function quarterStart(q: number): string {
  const m = (q - 1) * 3; // 0,3,6,9
  return `${today.getFullYear()}-${String(m + 1).padStart(2, "0")}-01`;
}

export default function ReportsPage() {
  const [transactions, setTransactions] = useState<Tx[]>([]);
  const [loading, setLoading] = useState(true);
  const [startDate, setStartDate] = useState(yearStart);
  const [endDate, setEndDate] = useState(todayStr);

  useEffect(() => {
    const fetchTx = async () => {
      const supabase = createClient();
      const { data, error } = await supabase
        .from("transactions")
        .select("id, date, description, amount, type, is_deductible, category_id, categories(name)")
        .order("date", { ascending: false })
        .limit(10000);
      if (!error && data) setTransactions(data as unknown as Tx[]);
      setLoading(false);
    };
    fetchTx();
  }, []);

  const filtered = useMemo(
    () => transactions.filter(t => t.date >= startDate && t.date <= endDate),
    [transactions, startDate, endDate]
  );

  const summary = useMemo(() => {
    const income = filtered.filter(t => t.type === "income").reduce((s, t) => s + Number(t.amount), 0);
    const expenses = filtered.filter(t => t.type === "expense");
    const expenseTotal = expenses.reduce((s, t) => s + Number(t.amount), 0);
    const deductible = expenses.filter(t => t.is_deductible).reduce((s, t) => s + Number(t.amount), 0);
    return { income, expenseTotal, deductible, net: income - expenseTotal, count: filtered.length };
  }, [filtered]);

  // Nigerian PIT estimate (self-employed/freelancer model): receipts − deductible expenses
  const taxEstimate = useMemo(() => {
    if (summary.income <= 0) return null;
    return estimateSelfEmployedTax(summary.income, summary.deductible);
  }, [summary]);

  const opportunities = useMemo(() => {
    if (!taxEstimate) return [];
    const uncategorized = filtered.filter(t => t.type === "expense" && !t.category_id);
    const merchantMap = new Map<string, number>();
    for (const t of uncategorized) {
      const key = (t.description || "Unknown").slice(0, 40);
      merchantMap.set(key, (merchantMap.get(key) || 0) + Number(t.amount));
    }
    const topMerchants = [...merchantMap.entries()]
      .map(([name, amount]) => ({ name, amount }))
      .sort((a, b) => b.amount - a.amount);
    return taxOpportunities({
      taxableIncome: taxEstimate.taxableIncome,
      uncategorizedExpenseCount: uncategorized.length,
      deductibleMarked: summary.deductible,
      topUncategorizedMerchants: topMerchants,
    });
  }, [taxEstimate, filtered, summary.deductible]);

  const downloadCsv = () => {
    const header = "Date,Description,Type,Category,Amount (NGN),Deductible";
    const rows = filtered.map(t => [
      t.date,
      `"${(t.description || "").replace(/"/g, '""')}"`,
      t.type,
      t.categories?.name || "Uncategorized",
      Number(t.amount).toFixed(2),
      t.is_deductible ? "Yes" : "No",
    ].join(","));
    const blob = new Blob([[header, ...rows].join("\n")], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `taxwise-report-${startDate}-to-${endDate}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const downloadAccountantPack = () => {
    const header = "Date,Description,Type,Category,Deductible,Amount (NGN)";
    const rows = filtered.map(t => [
      t.date,
      `"${(t.description || "").replace(/"/g, '""')}"`,
      t.type,
      t.categories?.name || "Uncategorized",
      t.is_deductible ? "Yes" : "No",
      Number(t.amount).toFixed(2),
    ].join(","));
    const packLines = [
      "",
      "TAXWISE ACCOUNTANT PACK",
      `Period,${startDate} to ${endDate}`,
      `Transactions,${filtered.length}`,
      `Total Income,${summary.income.toFixed(2)}`,
      `Total Expenses,${summary.expenseTotal.toFixed(2)}`,
      `Deductible Expenses,${summary.deductible.toFixed(2)}`,
      `Net,${summary.net.toFixed(2)}`,
      taxEstimate ? `Estimated Annual Tax,${taxEstimate.annualTax.toFixed(2)}` : "",
      taxEstimate ? `Taxable Income,${taxEstimate.taxableIncome.toFixed(2)}` : "",
      "",
      header,
      ...rows,
    ].filter(l => l !== undefined).join("\n");
    const blob = new Blob([packLines], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `taxwise-accountant-pack-${startDate}-to-${endDate}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (loading) return <div className="p-8 text-white">Loading transactions…</div>;

  return (
    <div className="p-8 max-w-5xl mx-auto">
      <h1 className="text-2xl font-bold mb-6">Reports</h1>

      <div className="p-6 bg-white dark:bg-[#15203c] rounded-lg shadow mb-6 print:hidden">
        <div className="flex flex-wrap gap-2 mb-4">
          {[
            ["YTD", `${today.getFullYear()}-01-01`, todayStr],
            ["Last Quarter", quarterStart(1), todayStr],
            ["This Year", yearStart, todayStr],
            ["Last Year", `${today.getFullYear() - 1}-01-01`, `${today.getFullYear() - 1}-12-31`],
          ].map(([label, s, e]) => (
            <button key={label as string}
              onClick={() => { setStartDate(s as string); setEndDate(e as string); }}
              className="px-3 py-1 text-sm border border-gray-300 dark:border-gray-600 rounded-md hover:bg-gray-50 dark:hover:bg-[#1a2540]">
              {label}
            </button>
          ))}
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">Start Date</label>
            <input type="date" value={startDate} onChange={e => setStartDate(e.target.value)}
              className="mt-1 block w-full p-2 border rounded-md dark:bg-[#0a0e19] dark:border-gray-700 dark:text-white" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">End Date</label>
            <input type="date" value={endDate} onChange={e => setEndDate(e.target.value)}
              className="mt-1 block w-full p-2 border rounded-md dark:bg-[#0a0e19] dark:border-gray-700 dark:text-white" />
          </div>
          <div className="flex items-end gap-2">
            <button onClick={downloadCsv} disabled={filtered.length === 0}
              className="flex-1 bg-primary-500 text-white py-2 rounded-md font-medium hover:bg-primary-600 disabled:opacity-50">
              Download CSV
            </button>
            <button onClick={downloadAccountantPack} disabled={filtered.length === 0}
              className="px-4 py-2 border border-primary-500 text-primary-600 dark:text-primary-400 rounded-md hover:bg-primary-50 dark:hover:bg-primary-900/20 disabled:opacity-50"
              title="CSV with summary header for your accountant">
              Accountant Pack
            </button>
            <button onClick={() => window.print()}
              className="px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md hover:bg-gray-50 dark:hover:bg-[#1a2540]">
              Print
            </button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
        {[
          ["Total Income", summary.income],
          ["Total Expenses", summary.expenseTotal],
          ["Net", summary.net],
          ["Deductibles", summary.deductible],
        ].map(([label, value]) => (
          <div key={label as string} className="p-4 bg-white dark:bg-[#15203c] rounded-lg shadow">
            <p className="text-sm text-gray-500 dark:text-gray-400">{label}</p>
            <p className="text-xl font-bold">₦{Number(value).toLocaleString()}</p>
          </div>
        ))}
      </div>

      {taxEstimate && (
        <div className="mb-6 p-6 bg-white dark:bg-[#15203c] rounded-lg shadow">
          <h2 className="text-lg font-semibold mb-1">Estimated Tax Position (Nigeria PIT)</h2>
          <p className="text-xs text-gray-500 mb-4">
            Based on Finance Act 2023 bands. Estimate only — not tax advice.
          </p>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-4">
            <div>
              <p className="text-sm text-gray-500">Taxable Income</p>
              <p className="text-lg font-bold">₦{taxEstimate.taxableIncome.toLocaleString()}</p>
            </div>
            <div>
              <p className="text-sm text-gray-500">Est. Annual Tax</p>
              <p className="text-lg font-bold">₦{taxEstimate.annualTax.toLocaleString()}</p>
            </div>
            <div>
              <p className="text-sm text-gray-500">Est. Monthly</p>
              <p className="text-lg font-bold">₦{taxEstimate.monthlyTax.toLocaleString()}</p>
            </div>
            <div>
              <p className="text-sm text-gray-500">Effective Rate</p>
              <p className="text-lg font-bold">{(taxEstimate.effectiveRate * 100).toFixed(1)}%</p>
            </div>
          </div>
          <div className="mb-4">
            <h3 className="text-sm font-semibold mb-2">Quarterly remittance estimate (self-employed)</h3>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
              {quarterlyPayments(taxEstimate.annualTax, parseInt(endDate.slice(0, 4)) || undefined).map(q => (
                <div key={q.quarter} className="text-sm bg-gray-50 dark:bg-[#1a2540] rounded p-2">
                  <p className="font-medium">{q.quarter} ({q.period})</p>
                  <p>₦{q.amount.toLocaleString()}</p>
                  <p className="text-xs text-gray-500">due {q.dueDate}</p>
                </div>
              ))}
            </div>
          </div>
          {opportunities.length > 0 && (
            <div>
              <h3 className="text-sm font-semibold mb-2">Ways to reduce your tax</h3>
              <ul className="space-y-2">
                {opportunities.map((o, i) => (
                  <li key={i} className="text-sm bg-gray-50 dark:bg-[#1a2540] rounded p-3">
                    <span className="font-medium">{o.title}</span>
                    {o.potentialSaving > 0 && (
                      <span className="ml-2 text-green-600 font-medium">
                        ~₦{o.potentialSaving.toLocaleString()} potential saving
                      </span>
                    )}
                    <p className="text-gray-500 mt-0.5">{o.detail}</p>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      <div className="bg-white dark:bg-[#15203c] rounded-lg shadow overflow-hidden">
        <table className="min-w-full text-sm">
          <thead className="bg-gray-50 dark:bg-[#1a2540]">
            <tr>
              <th className="p-3 text-left">Date</th>
              <th className="p-3 text-left">Description</th>
              <th className="p-3 text-left">Category</th>
              <th className="p-3 text-right">Amount</th>
            </tr>
          </thead>
          <tbody>
            {filtered.slice(0, 200).map(t => (
              <tr key={t.id} className="border-t border-gray-100 dark:border-gray-800">
                <td className="p-3 whitespace-nowrap">{t.date}</td>
                <td className="p-3 max-w-xs truncate">{t.description}</td>
                <td className="p-3">{t.categories?.name || "Uncategorized"}</td>
                <td className={`p-3 text-right whitespace-nowrap ${t.type === "income" ? "text-green-600" : "text-red-600"}`}>
                  {t.type === "income" ? "+" : "-"}₦{Number(t.amount).toLocaleString()}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {filtered.length > 200 && (
          <p className="p-3 text-sm text-gray-500">Showing first 200 of {filtered.length} transactions. Download CSV for the full report.</p>
        )}
        {filtered.length === 0 && (
          <p className="p-6 text-center text-gray-500">No transactions in this date range.</p>
        )}
      </div>
    </div>
  );
}
