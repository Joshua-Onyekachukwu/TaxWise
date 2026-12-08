"use client";

import React, { useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import { ApexOptions } from "apexcharts";
import { createClient } from "@/lib/supabase/client";
import { taxOpportunities } from "@/lib/tax/nigeria";
import { getTaxEngine } from "@/lib/tax/registry";
import { formatMoney } from "@/lib/format";
import { TaxDisclaimerBox } from "@/components/Common/TaxDisclaimer";

const Chart = dynamic(() => import("react-apexcharts"), { ssr: false });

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

interface Profile {
  full_name?: string | null;
  user_type?: string | null;
  business_name?: string | null;
  tin?: string | null;
  tax_office?: string | null;
  phone?: string | null;
  currency_code?: string | null;
  country_code?: string | null;
}

const today = new Date();
const yearStart = `${today.getFullYear()}-01-01`;
const todayStr = today.toISOString().split("T")[0];

function quarterStart(q: number): string {
  const m = (q - 1) * 3; // 0,3,6,9
  return `${today.getFullYear()}-${String(m + 1).padStart(2, "0")}-01`;
}

/** Shift an ISO date back one year (Feb 29 → Feb 28). */
function priorYearDate(iso: string): string {
  const d = new Date(`${iso}T00:00:00`);
  d.setFullYear(d.getFullYear() - 1);
  return d.toISOString().split("T")[0];
}

interface PeriodSummary {
  income: number;
  expenseTotal: number;
  deductible: number;
  net: number;
  count: number;
}

function summarize(list: Tx[]): PeriodSummary {
  const income = list.filter(t => t.type === "income").reduce((s, t) => s + Number(t.amount), 0);
  const expenses = list.filter(t => t.type === "expense");
  const expenseTotal = expenses.reduce((s, t) => s + Number(t.amount), 0);
  const deductible = expenses.filter(t => t.is_deductible).reduce((s, t) => s + Number(t.amount), 0);
  return { income, expenseTotal, deductible, net: income - expenseTotal, count: list.length };
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** Group transactions into monthly income/expense totals keyed "Mon YY". */
function monthlyTotals(list: Tx[]): Record<string, { income: number; expense: number }> {
  const map: Record<string, { income: number; expense: number }> = {};
  for (const t of list) {
    const d = new Date(`${t.date}T00:00:00`);
    const label = `${MONTHS[d.getMonth()]} ${String(d.getFullYear()).slice(2)}`;
    if (!map[label]) map[label] = { income: 0, expense: 0 };
    if (t.type === "income") map[label].income += Number(t.amount);
    else map[label].expense += Number(t.amount);
  }
  return map;
}

function monthKey(label: string): number {
  const [mn, y] = label.split(" ");
  return Number(y) * 12 + MONTHS.indexOf(mn);
}

/** Delta badge: shows change vs prior period with % when prior ≠ 0. */
function DeltaBadge({ current, prior, currency, invertColor = false }: { current: number; prior: number; currency: string; invertColor?: boolean }) {
  const delta = current - prior;
  const pct = prior !== 0 ? (delta / Math.abs(prior)) * 100 : null;
  const good = invertColor ? delta < 0 : delta > 0;
  const neutral = delta === 0;
  const cls = neutral
    ? "text-gray-500"
    : good
      ? "text-green-600 dark:text-green-400"
      : "text-red-600 dark:text-red-400";
  const arrow = neutral ? "→" : delta > 0 ? "▲" : "▼";
  return (
    <span className={`text-xs font-medium ${cls}`}>
      {arrow} {formatMoney(Math.abs(delta), currency)}
      {pct !== null && ` (${delta > 0 ? "+" : ""}${pct.toFixed(0)}%)`}
    </span>
  );
}

export default function ReportsPage() {
  const [transactions, setTransactions] = useState<Tx[]>([]);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [sharing, setSharing] = useState(false);
  const [shareUrl, setShareUrl] = useState<string | null>(null);
  const [linkCopied, setLinkCopied] = useState(false);
  const currency = profile?.currency_code || "NGN";
  const [loading, setLoading] = useState(true);
  const [startDate, setStartDate] = useState(yearStart);
  const [endDate, setEndDate] = useState(todayStr);

  useEffect(() => {
    const fetchTx = async () => {
      const supabase = createClient();
      const [{ data, error }, { data: { session } }] = await Promise.all([
        supabase
          .from("transactions")
          .select("id, date, description, amount, type, is_deductible, category_id, categories(name)")
          .order("date", { ascending: false })
          .limit(10000),
        supabase.auth.getSession(),
      ]);
      if (!error && data) setTransactions(data as unknown as Tx[]);
      const user = session?.user;
      if (user) {
        const { data: prof } = await supabase
          .from("profiles")
          .select("full_name, user_type, business_name, tin, tax_office, phone, currency_code, country_code")
          .eq("user_id", user.id)
          .maybeSingle();
        if (prof) setProfile(prof as Profile);
      }
      setLoading(false);
    };
    fetchTx();
  }, []);

  const filtered = useMemo(
    () => transactions.filter(t => t.date >= startDate && t.date <= endDate),
    [transactions, startDate, endDate]
  );

  const summary = useMemo(() => summarize(filtered), [filtered]);

  // Taxpayer type drives the estimate model: 'individual' → employee (PAYE-style),
  // 'freelancer'/'business' → self-employed (receipts − deductible expenses).
  const isEmployee = profile?.user_type === "individual";

  // Country-aware tax engine — resolved from profile.country_code (defaults to NG).
  const engine = useMemo(() => getTaxEngine(profile?.country_code), [profile?.country_code]);

  // Tax estimate for the selected period, via the resolved country engine
  const taxEstimate = useMemo(() => {
    if (summary.income <= 0) return null;
    return isEmployee
      ? engine.estimateEmployee({ grossAnnual: summary.income })
      : engine.estimateSelfEmployed(summary.income, summary.deductible);
  }, [summary, isEmployee, engine]);

  // Secondary estimate so 'individual' users can also see the self-employed model
  // (and self-employed users can see the employee model) for comparison.
  const altEstimate = useMemo(() => {
    if (summary.income <= 0) return null;
    return isEmployee
      ? engine.estimateSelfEmployed(summary.income, summary.deductible)
      : engine.estimateEmployee({ grossAnnual: summary.income });
  }, [summary, isEmployee, engine]);

  // Comparison: tax if NO expenses were deducted vs with deductibles applied
  // (only meaningful for the self-employed model — employee reliefs aren't expense-driven)
  const taxWithoutDeductions = useMemo(() => {
    if (summary.income <= 0 || isEmployee) return null;
    return engine.estimateSelfEmployed(summary.income, 0);
  }, [summary, isEmployee, engine]);

  const taxSaved = useMemo(() => {
    if (!taxEstimate || !taxWithoutDeductions) return 0;
    return Math.max(0, taxWithoutDeductions.annualTax - taxEstimate.annualTax);
  }, [taxEstimate, taxWithoutDeductions]);

  // Year-over-year: equivalent period one year earlier, computed from the
  // already-fetched transaction set (no extra query needed).
  const priorRange = useMemo(
    () => ({ start: priorYearDate(startDate), end: priorYearDate(endDate) }),
    [startDate, endDate]
  );
  const priorSummary = useMemo(
    () => summarize(transactions.filter(t => t.date >= priorRange.start && t.date <= priorRange.end)),
    [transactions, priorRange]
  );
  const priorTaxEstimate = useMemo(() => {
    if (priorSummary.income <= 0) return null;
    return isEmployee
      ? engine.estimateEmployee({ grossAnnual: priorSummary.income })
      : engine.estimateSelfEmployed(priorSummary.income, priorSummary.deductible);
  }, [priorSummary, isEmployee, engine]);

  // Year-over-year monthly cash flow: current period vs the equivalent
  // prior-year period, grouped by month.
  const yoy = useMemo(() => {
    const cur = monthlyTotals(filtered);
    const prior = monthlyTotals(
      transactions.filter(t => t.date >= priorRange.start && t.date <= priorRange.end)
    );
    const labels = Array.from(new Set([...Object.keys(cur), ...Object.keys(prior)])).sort(
      (a, b) => monthKey(a) - monthKey(b)
    );
    return {
      categories: labels,
      currentIncome: labels.map(l => cur[l]?.income ?? 0),
      currentExpense: labels.map(l => cur[l]?.expense ?? 0),
      priorIncome: labels.map(l => prior[l]?.income ?? 0),
      priorExpense: labels.map(l => prior[l]?.expense ?? 0),
    };
  }, [filtered, transactions, priorRange]);

  const yoyOptions: ApexOptions = {
    theme: { mode: "dark" },
    chart: { type: "bar", toolbar: { show: false }, stacked: false },
    colors: ["#c6f56f", "#fd5812", "#864ffe", "#5d6a7d"],
    plotOptions: { bar: { columnWidth: "60%", borderRadius: 4, borderRadiusApplication: "end" } },
    dataLabels: { enabled: false },
    grid: { borderColor: "#2a333e", strokeDashArray: 4 },
    xaxis: {
      categories: yoy.categories,
      axisTicks: { show: false },
      axisBorder: { show: false },
      labels: { style: { colors: "#8b95a7", fontSize: "11px" } },
    },
    yaxis: {
      labels: {
        style: { colors: "#8b95a7", fontSize: "11px" },
        formatter: (val) => (val >= 1000 ? `${(val / 1000).toFixed(0)}k` : `${val}`),
      },
    },
    tooltip: { y: { formatter: (val) => formatMoney(val, currency) } },
    legend: { position: "top", horizontalAlign: "right", fontSize: "12px", markers: { size: 6, shape: "circle" } },
  };

  const yoySeries = [
    { name: "Income (this period)", data: yoy.currentIncome },
    { name: "Expenses (this period)", data: yoy.currentExpense },
    { name: "Income (prior year)", data: yoy.priorIncome },
    { name: "Expenses (prior year)", data: yoy.priorExpense },
  ];

  // Deductible spend broken down by category for the selected period.
  const deductibleBreakdown = useMemo(() => {
    const map = new Map<string, { total: number; deductible: number }>();
    for (const t of filtered) {
      if (t.type !== "expense") continue;
      const cat = t.categories?.name || "Uncategorized";
      const entry = map.get(cat) ?? { total: 0, deductible: 0 };
      entry.total += Number(t.amount);
      if (t.is_deductible) entry.deductible += Number(t.amount);
      map.set(cat, entry);
    }
    return [...map.entries()]
      .map(([name, v]) => ({ name, ...v, pct: v.total > 0 ? v.deductible / v.total : 0 }))
      .sort((a, b) => b.deductible - a.deductible)
      .slice(0, 8);
  }, [filtered]);

  // VAT estimate for registered businesses: engine's VAT rate on income,
  // same rate on deductible expenses (recoverable only if VAT-registered).
  const vatEstimate = useMemo(() => {
    if (profile?.user_type !== "business" || summary.income <= 0) return null;
    return engine.estimateVat(summary.income, summary.deductible);
  }, [profile?.user_type, summary, engine]);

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
    const header = `Date,Description,Type,Category,Amount (${currency}),Deductible`;
    const disclaimer = [
      "# TAXwise Report — estimate only, not a statutory tax filing. Not tax advice.",
      "# TAXwise is not a tax authority or licensed tax practitioner/accountant.",
      "# Have a qualified tax professional review before use.",
    ];
    const rows = filtered.map(t => [
      t.date,
      `"${(t.description || "").replace(/"/g, '""')}"`,
      t.type,
      t.categories?.name || "Uncategorized",
      Number(t.amount).toFixed(2),
      t.is_deductible ? "Yes" : "No",
    ].join(","));
    const blob = new Blob([[...disclaimer, header, ...rows].join("\n")], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `taxwise-report-${startDate}-to-${endDate}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const downloadAccountantPack = () => {
    const header = `Date,Description,Type,Category,Deductible,Amount (${currency})`;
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
      `Generated,${new Date().toISOString().split("T")[0]}`,
      ...(profile?.full_name ? [`Taxpayer,${profile.full_name}`] : []),
      ...(profile?.business_name ? [`Business,${profile.business_name}`] : []),
      ...(profile?.user_type ? [`Taxpayer Type,${profile.user_type}`] : []),
      ...(profile?.tin ? [`TIN,${profile.tin}`] : []),
      ...(profile?.tax_office ? [`Tax Office,${profile.tax_office}`] : []),
      ...(profile?.phone ? [`Phone,${profile.phone}`] : []),
      "",
      "DISCLAIMER: This pack is an estimate generated by TAXwise software.",
      "TAXwise is a record-organization tool — it is NOT a tax authority and is",
      "NOT a licensed tax practitioner, accountant, or tax consultant.",
      "It is NOT a statutory tax return or filing with FIRS or any State IRS.",
      "Nothing here constitutes tax, legal, or financial advice.",
      "Please have a qualified tax professional verify all figures before use.",
      "",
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

  const handleShare = async () => {
    setSharing(true);
    setShareUrl(null);
    try {
      const supabase = createClient();
      const { data: { session } } = await supabase.auth.getSession();
      const user = session?.user;
      if (!user) return;
      const { data, error } = await supabase
        .from("report_shares")
        .insert({ user_id: user.id, label: `Report ${startDate} to ${endDate}` })
        .select("token")
        .single();
      if (error || !data) {
        alert("Could not create share link: " + (error?.message || "unknown error"));
        return;
      }
      const url = `${window.location.origin}/shared-report/${data.token}`;
      setShareUrl(url);
      await navigator.clipboard.writeText(url).catch(() => {});
    } finally {
      setSharing(false);
    }
  };

  if (loading) return <div className="p-8 text-white">Loading transactions…</div>;

  return (
    <div className="max-w-5xl mx-auto print-report">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-black dark:text-white">Reports</h1>
        <p className="text-sm text-gray-500 mt-1">Period summaries, tax estimates and exportable reports.</p>
      </div>

      <div className="p-5 md:p-6 bg-[#181d26] border border-[#2a333e] rounded-2xl mb-6 print:hidden">
        <div className="flex flex-wrap gap-2 mb-4">
          {[
            ["YTD", `${today.getFullYear()}-01-01`, todayStr],
            ["Last Quarter", quarterStart(1), todayStr],
            ["This Year", yearStart, todayStr],
            ["Last Year", `${today.getFullYear() - 1}-01-01`, `${today.getFullYear() - 1}-12-31`],
          ].map(([label, s, e]) => {
            const active = startDate === s && endDate === e;
            return (
              <button key={label as string}
                onClick={() => { setStartDate(s as string); setEndDate(e as string); }}
                className={`px-4 py-1.5 text-sm font-medium rounded-full border transition-colors ${
                  active
                    ? 'bg-[#864ffe]/15 border-[#864ffe]/60 text-[#a585ff]'
                    : 'border-[#2a333e] text-gray-400 hover:border-[#a585ff]/40 hover:text-white'
                }`}>
                {label}
              </button>
            );
          })}
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
          <div>
            <label className="block text-sm font-medium text-gray-400">Start Date</label>
            <input type="date" value={startDate} onChange={e => setStartDate(e.target.value)}
              className="mt-1 block w-full p-2.5 border border-[#2a333e] rounded-xl dark:bg-[#0f1217] dark:text-white [color-scheme:dark]" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-400">End Date</label>
            <input type="date" value={endDate} onChange={e => setEndDate(e.target.value)}
              className="mt-1 block w-full p-2.5 border border-[#2a333e] rounded-xl dark:bg-[#0f1217] dark:text-white [color-scheme:dark]" />
          </div>
          <div className="flex items-end gap-2 flex-wrap">
            <button onClick={downloadCsv} disabled={filtered.length === 0}
              className="flex-1 min-w-[120px] bg-[#864ffe] text-white py-2.5 rounded-full font-semibold hover:bg-[#7c31f6] disabled:opacity-50 transition-colors">
              Download CSV
            </button>
            <button onClick={downloadAccountantPack} disabled={filtered.length === 0}
              className="px-4 py-2.5 border border-[#864ffe]/60 text-[#a585ff] rounded-full hover:bg-[#864ffe]/10 disabled:opacity-50 transition-colors text-sm font-medium"
              title="CSV with summary header for your accountant">
              Accountant Pack
            </button>
            <button onClick={() => window.print()}
              className="px-4 py-2.5 border border-[#2a333e] text-gray-300 rounded-full hover:bg-[#1f252f] transition-colors text-sm font-medium">
              Print
            </button>
            <button onClick={handleShare} disabled={sharing}
              className="px-4 py-2.5 border border-[#864ffe]/60 text-[#a585ff] rounded-full hover:bg-[#864ffe]/10 disabled:opacity-50 transition-colors text-sm font-medium"
              title="Create a read-only share link for your accountant">
              {sharing ? "Creating…" : "Share"}
            </button>
          </div>
        </div>
        {shareUrl && (
          <div className="bg-[#0f1217] border border-[#2a333e] rounded-xl p-4">
            <div className="flex items-center gap-2 mb-2">
              <span className="material-symbols-outlined !text-[18px] text-[#c6f56f]">link</span>
              <p className="text-xs font-semibold text-gray-300 uppercase tracking-wide">Share link ready</p>
            </div>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                readOnly
                value={shareUrl}
                onFocus={e => e.target.select()}
                className="flex-1 min-w-0 px-3 py-2 text-sm bg-[#181d26] border border-[#2a333e] rounded-lg text-gray-300"
              />
              <button
                onClick={async () => {
                  await navigator.clipboard.writeText(shareUrl).catch(() => {});
                  setLinkCopied(true);
                  setTimeout(() => setLinkCopied(false), 2000);
                }}
                className="px-4 py-2 text-sm font-semibold text-white bg-[#864ffe] rounded-lg hover:bg-[#7c31f6] transition-colors"
              >
                {linkCopied ? "Copied!" : "Copy link"}
              </button>
            </div>
            <p className="text-xs text-gray-500 mt-2">Read-only · expires in 30 days · anyone with the link can view this report</p>
          </div>
        )}
      </div>

      {/* Filer identity — appears on the printed report */}
      {(profile?.full_name || profile?.business_name || profile?.tin) && (
        <div className="mb-6 p-4 md:p-5 bg-[#181d26] border border-[#2a333e] rounded-2xl print:block">
          <p className="text-xs text-gray-500 uppercase tracking-wide mb-2 font-semibold">Tax Report — {startDate} to {endDate}</p>
          <div className="flex flex-wrap gap-x-6 gap-y-1.5 text-sm">
            {profile?.full_name && <span><span className="text-gray-500">Name:</span> <strong className="text-white">{profile.full_name}</strong></span>}
            {profile?.business_name && <span><span className="text-gray-500">Business:</span> <strong className="text-white">{profile.business_name}</strong></span>}
            {profile?.user_type && <span><span className="text-gray-500">Type:</span> {profile.user_type}</span>}
            {profile?.tin && <span><span className="text-gray-500">TIN:</span> {profile.tin}</span>}
            {profile?.tax_office && <span><span className="text-gray-500">Tax Office:</span> {profile.tax_office}</span>}
          </div>
        </div>
      )}

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
        {[
          ["Total Income", summary.income, "text-[#c6f56f]", "attach_money"],
          ["Total Expenses", summary.expenseTotal, "text-[#fd5812]", "account_balance_wallet"],
          ["Net", summary.net, "text-white", "trending_up"],
          ["Deductibles", summary.deductible, "text-[#f9eb57]", "savings"],
        ].map(([label, value, color, icon]) => (
          <div key={label as string} className="p-4 md:p-5 bg-[#181d26] border border-[#2a333e] rounded-2xl">
            <div className="flex items-center justify-between mb-2">
              <p className="text-xs text-gray-500 font-medium">{label}</p>
              <span className={`material-symbols-outlined !text-[18px] ${color as string}`}>{icon as string}</span>
            </div>
            <p className={`text-xl md:text-2xl font-bold ${color as string}`}>{formatMoney(Number(value), currency)}</p>
          </div>
        ))}
      </div>

      {/* Year-over-year comparison vs the equivalent prior-year period */}
      {priorSummary.count > 0 && (
        <div className="mb-6 bg-[#181d26] border border-[#2a333e] rounded-2xl p-5 md:p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-bold text-white">Year-over-Year</h2>
              <p className="text-xs text-gray-500 mt-0.5">vs same period last year ({priorRange.start} → {priorRange.end})</p>
            </div>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-5">
            {[
              ["Income", summary.income, priorSummary.income, false],
              ["Expenses", summary.expenseTotal, priorSummary.expenseTotal, true],
              ["Net", summary.net, priorSummary.net, false],
              ["Est. Tax", taxEstimate?.annualTax ?? 0, priorTaxEstimate?.annualTax ?? 0, true],
            ].map(([label, cur, prev, invert]) => (
              <div key={label as string} className="bg-[#0f1217] border border-[#2a333e] rounded-xl p-3.5">
                <p className="text-xs text-gray-500">{label}</p>
                <p className="text-lg font-bold text-white">{formatMoney(Number(cur), currency)}</p>
                <DeltaBadge current={Number(cur)} prior={Number(prev)} currency={currency} invertColor={Boolean(invert)} />
              </div>
            ))}
          </div>
          {yoy.categories.length > 0 && (
            <Chart options={yoyOptions} series={yoySeries} type="bar" height={280} />
          )}
        </div>
      )}

      {taxEstimate && (
        <div className="mb-6 p-5 md:p-6 bg-[#181d26] border border-[#2a333e] rounded-2xl">
          <h2 className="text-lg font-semibold mb-1">Estimated Tax Position ({engine.config.name})</h2>
          <p className="text-xs text-gray-500 mb-1">
            {isEmployee
              ? "Employee model — PAYE-style reliefs for residents."
              : "Self-employed / freelancer model — gross receipts minus deductible expenses."}
            {" "}Estimate only — not tax advice.
          </p>
          {isEmployee && (
            <p className="text-xs text-amber-600 dark:text-amber-400 mb-3">
              Pension, NHF and NHIS contributions aren&apos;t collected yet, so they&apos;re treated as {formatMoney(0, currency)} — taxable income (and tax) may be overstated. Add those details for a more accurate estimate.
            </p>
          )}

          {/* What you could have paid vs what deductibles save you (self-employed only) */}
          {taxWithoutDeductions && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mb-5">
            <div className="bg-red-500/10 border border-red-500/25 rounded-xl p-4">
              <p className="text-xs text-gray-500 uppercase tracking-wide">Tax without deductions</p>
              <p className="text-xl font-bold text-red-400">{formatMoney(taxWithoutDeductions.annualTax, currency)}</p>
              <p className="text-xs text-gray-500 mt-1">If every expense were non-deductible</p>
            </div>
            <div className="bg-[#c6f56f]/10 border border-[#c6f56f]/25 rounded-xl p-4">
              <p className="text-xs text-gray-500 uppercase tracking-wide">Est. tax with deductions</p>
              <p className="text-xl font-bold text-[#c6f56f]">{formatMoney(taxEstimate.annualTax, currency)}</p>
              <p className="text-xs text-gray-500 mt-1">After {formatMoney(summary.deductible, currency)} in deductible expenses</p>
            </div>
            <div className="bg-[#864ffe]/15 border border-[#864ffe]/40 rounded-xl p-4">
              <p className="text-xs text-gray-500 uppercase tracking-wide">You save</p>
              <p className="text-xl font-bold text-[#a585ff]">{formatMoney(taxSaved, currency)}</p>
              <p className="text-xs text-gray-500 mt-1">≈ {summary.deductible > 0 ? ((taxSaved / summary.deductible) * 100).toFixed(0) : 0}% effective relief on deductible spend</p>
            </div>
          </div>
          )}

          {/* Employee vs self-employed model comparison */}
          {altEstimate && (
            <p className="text-xs text-gray-500 dark:text-gray-400 mb-4">
              {isEmployee
                ? "If this income is business receipts instead, the self-employed model gives "
                : "If this income is employment income instead, the employee model gives "}
              <strong>{formatMoney(altEstimate.annualTax, currency)}/yr</strong>
              {" "}({formatMoney(altEstimate.monthlyTax, currency)}/mo).
            </p>
          )}

          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-4">
            <div className="bg-[#0f1217] border border-[#2a333e] rounded-xl p-3.5">
              <p className="text-xs text-gray-500">Taxable Income</p>
              <p className="text-lg font-bold text-white">{formatMoney(taxEstimate.taxableIncome, currency)}</p>
            </div>
            <div className="bg-[#0f1217] border border-[#2a333e] rounded-xl p-3.5">
              <p className="text-xs text-gray-500">Est. Annual Tax</p>
              <p className="text-lg font-bold text-white">{formatMoney(taxEstimate.annualTax, currency)}</p>
            </div>
            <div className="bg-[#0f1217] border border-[#2a333e] rounded-xl p-3.5">
              <p className="text-xs text-gray-500">Est. Monthly</p>
              <p className="text-lg font-bold text-white">{formatMoney(taxEstimate.monthlyTax, currency)}</p>
            </div>
            <div className="bg-[#0f1217] border border-[#2a333e] rounded-xl p-3.5">
              <p className="text-xs text-gray-500">Effective Rate</p>
              <p className="text-lg font-bold text-white">{(taxEstimate.effectiveRate * 100).toFixed(1)}%</p>
            </div>
          </div>
          {isEmployee ? (
            <p className="text-xs text-gray-500 dark:text-gray-400 mb-4">
              As an employee, tax is typically remitted monthly via PAYE by your employer — est. {formatMoney(taxEstimate.monthlyTax, currency)}/month.
            </p>
          ) : (
          <div className="mb-4">
            <h3 className="text-sm font-semibold mb-2">{engine.config.remittanceCadence === "quarterly" ? "Quarterly" : "Monthly"} remittance estimate ({isEmployee ? "employee" : "self-employed"})</h3>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
              {engine.remittanceSchedule(taxEstimate.annualTax, parseInt(endDate.slice(0, 4)) || undefined).map(q => (
                <div key={q.label} className="text-sm bg-[#0f1217] border border-[#2a333e] rounded-xl p-3">
                  <p className="font-semibold text-white">{q.label} <span className="text-gray-500 font-normal">({q.period})</span></p>
                  <p className="text-white mt-0.5">{formatMoney(q.amount, currency)}</p>
                  <p className="text-xs text-gray-500">due {q.dueDate}</p>
                </div>
              ))}
            </div>
          </div>
          )}
          {opportunities.length > 0 && (
            <div>
              <h3 className="text-sm font-semibold mb-2">Ways to reduce your tax</h3>
              <ul className="space-y-2">
                {opportunities.map((o, i) => (
                  <li key={i} className="text-sm bg-[#0f1217] border border-[#2a333e] rounded-xl p-3.5">
                    <span className="font-semibold text-white">{o.title}</span>
                    {o.potentialSaving > 0 && (
                      <span className="ml-2 text-[#c6f56f] font-semibold">
                        ~{formatMoney(o.potentialSaving, currency)} potential saving
                      </span>
                    )}
                    <p className="text-gray-500 mt-0.5">{o.detail}</p>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Legal disclaimer — printed with the report */}
          <div className="mt-5 pt-4 border-t border-gray-200 dark:border-[#2a333e]">
            <TaxDisclaimerBox />
            {engine.config.taxAuthority !== "FIRS" && (
              <p className="mt-2 text-xs text-amber-900 dark:text-amber-200">{engine.disclaimer()}</p>
            )}
          </div>
        </div>
      )}

      {/* VAT estimate — businesses only */}
      {vatEstimate && (
        <div className="mb-6 p-5 md:p-6 bg-[#181d26] border border-[#2a333e] rounded-2xl">
          <h2 className="text-lg font-semibold text-white mb-1">VAT Estimate ({(engine.config.vatRate * 100).toFixed(engine.config.vatRate * 100 % 1 === 0 ? 0 : 1)}%)</h2>
          <p className="text-xs text-gray-500 mb-4">
            Standard VAT rate for {engine.config.name}. Estimate only — assumes all income is standard-rated and expenses bear VAT.
          </p>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div className="bg-[#0f1217] border border-[#2a333e] rounded-xl p-4">
              <p className="text-xs text-gray-500 uppercase tracking-wide">Output VAT</p>
              <p className="text-xl font-bold text-white">{formatMoney(vatEstimate.outputVat, currency)}</p>
              <p className="text-xs text-gray-500 mt-1">{(engine.config.vatRate * 100).toFixed(1)}% on {formatMoney(summary.income, currency)} income</p>
            </div>
            <div className="bg-[#0f1217] border border-[#2a333e] rounded-xl p-4">
              <p className="text-xs text-gray-500 uppercase tracking-wide">Input VAT</p>
              <p className="text-xl font-bold text-white">{formatMoney(vatEstimate.inputVat, currency)}</p>
              <p className="text-xs text-gray-500 mt-1">{(engine.config.vatRate * 100).toFixed(1)}% on {formatMoney(summary.deductible, currency)} deductible expenses</p>
            </div>
            <div className="bg-[#864ffe]/15 border border-[#864ffe]/40 rounded-xl p-4">
              <p className="text-xs text-gray-500 uppercase tracking-wide">Net VAT payable</p>
              <p className="text-xl font-bold text-[#a585ff]">{formatMoney(vatEstimate.netVat, currency)}</p>
              <p className="text-xs text-gray-500 mt-1">Output − input</p>
            </div>
          </div>
          <p className="text-xs text-gray-500 dark:text-gray-400 mt-3">
            Input VAT is only recoverable if your business is <strong>VAT-registered</strong> with {engine.config.taxAuthority} and your suppliers charged VAT. Exempt supplies (e.g. some financial/educational services) don&apos;t attract output VAT.
          </p>
        </div>
      )}

      {/* Deductible breakdown by category */}
      {deductibleBreakdown.length > 0 && (
        <div className="mb-6 bg-[#181d26] border border-[#2a333e] rounded-2xl overflow-hidden">
          <div className="px-5 md:px-6 pt-5 pb-3">
            <h2 className="text-base font-bold text-white">Deductible Breakdown</h2>
            <p className="text-xs text-gray-500 mt-0.5">Expense categories ranked by deductible spend in this period</p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm min-w-[640px]">
              <thead className="bg-[#1f252f]">
                <tr>
                  <th className="px-5 md:px-6 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wide">Category</th>
                  <th className="px-5 md:px-6 py-3 text-right text-xs font-semibold text-gray-500 uppercase tracking-wide">Total spent</th>
                  <th className="px-5 md:px-6 py-3 text-right text-xs font-semibold text-gray-500 uppercase tracking-wide">Deductible</th>
                  <th className="px-5 md:px-6 py-3 text-right text-xs font-semibold text-gray-500 uppercase tracking-wide">% deductible</th>
                </tr>
              </thead>
              <tbody>
                {deductibleBreakdown.map(row => (
                  <tr key={row.name} className="border-t border-[#2a333e]/60 hover:bg-[#1f252f]/50 transition-colors">
                    <td className="px-5 md:px-6 py-3 text-white font-medium">{row.name}</td>
                    <td className="px-5 md:px-6 py-3 text-right text-gray-300 whitespace-nowrap">{formatMoney(row.total, currency)}</td>
                    <td className="px-5 md:px-6 py-3 text-right font-semibold text-[#c6f56f] whitespace-nowrap">{formatMoney(row.deductible, currency)}</td>
                    <td className="px-5 md:px-6 py-3 text-right whitespace-nowrap">
                      <span className="inline-block min-w-[44px] text-right">{(row.pct * 100).toFixed(0)}%</span>
                      <span className="hidden sm:inline-block ml-2 h-1.5 w-16 bg-[#2a333e] rounded-full align-middle overflow-hidden">
                        <span className="block h-full bg-[#c6f56f] rounded-full" style={{ width: `${Math.min(100, row.pct * 100)}%` }} />
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <div className="bg-[#181d26] border border-[#2a333e] rounded-2xl overflow-hidden">
        <div className="px-5 md:px-6 pt-5 pb-3">
          <h2 className="text-base font-bold text-white">Transactions in Period</h2>
          <p className="text-xs text-gray-500 mt-0.5">{filtered.length} record{filtered.length === 1 ? '' : 's'}{filtered.length > 200 ? ' — first 200 shown' : ''}</p>
        </div>
        <div className="overflow-x-auto">
        <table className="w-full text-sm min-w-[640px]">
          <thead className="bg-[#1f252f]">
            <tr>
              <th className="px-5 md:px-6 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wide">Date</th>
              <th className="px-5 md:px-6 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wide">Description</th>
              <th className="px-5 md:px-6 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wide">Category</th>
              <th className="px-5 md:px-6 py-3 text-right text-xs font-semibold text-gray-500 uppercase tracking-wide">Amount</th>
            </tr>
          </thead>
          <tbody>
            {filtered.slice(0, 200).map(t => (
              <tr key={t.id} className="border-t border-[#2a333e]/60 hover:bg-[#1f252f]/50 transition-colors">
                <td className="px-5 md:px-6 py-3 whitespace-nowrap text-gray-400">{t.date}</td>
                <td className="px-5 md:px-6 py-3 max-w-xs truncate text-white">{t.description}</td>
                <td className="px-5 md:px-6 py-3 text-gray-300">{t.categories?.name || "Uncategorized"}</td>
                <td className={`px-5 md:px-6 py-3 text-right whitespace-nowrap font-semibold ${t.type === "income" ? "text-[#c6f56f]" : "text-white"}`}>
                  {t.type === "income" ? "+" : "-"}{formatMoney(Number(t.amount), currency)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        </div>
        {filtered.length > 200 && (
          <p className="px-5 md:px-6 py-3 text-sm text-gray-500 border-t border-[#2a333e]/60">Showing first 200 of {filtered.length} transactions. Download CSV for the full report.</p>
        )}
        {filtered.length === 0 && (
          <p className="p-6 text-center text-gray-500">No transactions in this date range.</p>
        )}
      </div>
    </div>
  );
}
