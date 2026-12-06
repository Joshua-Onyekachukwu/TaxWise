"use client";

import React, { useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { estimateSelfEmployedTax, estimateEmployeeTax, estimateVat, taxOpportunities, quarterlyPayments } from "@/lib/tax/nigeria";
import { formatMoney } from "@/lib/format";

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
          .select("full_name, user_type, business_name, tin, tax_office, phone, currency_code")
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

  // Nigerian PIT estimate for the selected period
  const taxEstimate = useMemo(() => {
    if (summary.income <= 0) return null;
    return isEmployee
      ? estimateEmployeeTax({ grossAnnual: summary.income })
      : estimateSelfEmployedTax(summary.income, summary.deductible);
  }, [summary, isEmployee]);

  // Secondary estimate so 'individual' users can also see the self-employed model
  // (and self-employed users can see the employee model) for comparison.
  const altEstimate = useMemo(() => {
    if (summary.income <= 0) return null;
    return isEmployee
      ? estimateSelfEmployedTax(summary.income, summary.deductible)
      : estimateEmployeeTax({ grossAnnual: summary.income });
  }, [summary, isEmployee]);

  // Comparison: tax if NO expenses were deducted vs with deductibles applied
  // (only meaningful for the self-employed model — employee reliefs aren't expense-driven)
  const taxWithoutDeductions = useMemo(() => {
    if (summary.income <= 0 || isEmployee) return null;
    return estimateSelfEmployedTax(summary.income, 0);
  }, [summary, isEmployee]);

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
      ? estimateEmployeeTax({ grossAnnual: priorSummary.income })
      : estimateSelfEmployedTax(priorSummary.income, priorSummary.deductible);
  }, [priorSummary, isEmployee]);

  // VAT estimate for registered businesses: 7.5% output on income,
  // 7.5% input on deductible expenses (recoverable only if VAT-registered).
  const vatEstimate = useMemo(() => {
    if (profile?.user_type !== "business" || summary.income <= 0) return null;
    return estimateVat(summary.income, summary.deductible);
  }, [profile?.user_type, summary]);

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
    const disclaimer = [
      "# TAXwise Report — estimate only, not a statutory tax filing. Not tax advice.",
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
      `Generated,${new Date().toISOString().split("T")[0]}`,
      ...(profile?.full_name ? [`Taxpayer,${profile.full_name}`] : []),
      ...(profile?.business_name ? [`Business,${profile.business_name}`] : []),
      ...(profile?.user_type ? [`Taxpayer Type,${profile.user_type}`] : []),
      ...(profile?.tin ? [`TIN,${profile.tin}`] : []),
      ...(profile?.tax_office ? [`Tax Office,${profile.tax_office}`] : []),
      ...(profile?.phone ? [`Phone,${profile.phone}`] : []),
      "",
      "DISCLAIMER: This pack is an estimate generated by TAXwise software.",
      "It is NOT a statutory tax return or filing with FIRS or any State IRS.",
      "TAXwise is not a licensed tax practitioner. Please verify with a qualified tax professional.",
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
            <button onClick={handleShare} disabled={sharing}
              className="px-4 py-2 border border-primary-500 text-primary-600 dark:text-primary-400 rounded-md hover:bg-primary-50 dark:hover:bg-primary-900/20 disabled:opacity-50"
              title="Create a read-only share link for your accountant">
              {sharing ? "Creating…" : "Share"}
            </button>
          </div>
        </div>
        {shareUrl && (
          <p className="text-sm text-green-600 mb-4">
            Share link copied to clipboard: <a href={shareUrl} target="_blank" rel="noreferrer" className="underline break-all">{shareUrl}</a>
            <span className="block text-xs text-gray-500 mt-1">Read-only · expires in 30 days · anyone with the link can view this report</span>
          </p>
        )}
      </div>

      {/* Filer identity — appears on the printed report */}
      {(profile?.full_name || profile?.business_name || profile?.tin) && (
        <div className="mb-6 p-4 bg-white dark:bg-[#15203c] rounded-lg shadow print:block">
          <p className="text-xs text-gray-500 uppercase tracking-wide mb-1">Tax Report — {startDate} to {endDate}</p>
          <div className="flex flex-wrap gap-x-6 gap-y-1 text-sm">
            {profile?.full_name && <span><span className="text-gray-500">Name:</span> <strong>{profile.full_name}</strong></span>}
            {profile?.business_name && <span><span className="text-gray-500">Business:</span> <strong>{profile.business_name}</strong></span>}
            {profile?.user_type && <span><span className="text-gray-500">Type:</span> {profile.user_type}</span>}
            {profile?.tin && <span><span className="text-gray-500">TIN:</span> {profile.tin}</span>}
            {profile?.tax_office && <span><span className="text-gray-500">Tax Office:</span> {profile.tax_office}</span>}
          </div>
        </div>
      )}

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
        {[
          ["Total Income", summary.income],
          ["Total Expenses", summary.expenseTotal],
          ["Net", summary.net],
          ["Deductibles", summary.deductible],
        ].map(([label, value]) => (
          <div key={label as string} className="p-4 bg-white dark:bg-[#15203c] rounded-lg shadow">
            <p className="text-sm text-gray-500 dark:text-gray-400">{label}</p>
            <p className="text-xl font-bold">{formatMoney(Number(value), currency)}</p>
          </div>
        ))}
      </div>

      {/* Year-over-year comparison vs the equivalent prior-year period */}
      {priorSummary.count > 0 && (
        <div className="mb-6 p-4 bg-white dark:bg-[#15203c] rounded-lg shadow">
          <p className="text-xs text-gray-500 dark:text-gray-400 uppercase tracking-wide mb-2">
            vs same period last year ({priorRange.start} → {priorRange.end})
          </p>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {[
              ["Income", summary.income, priorSummary.income, false],
              ["Expenses", summary.expenseTotal, priorSummary.expenseTotal, true],
              ["Net", summary.net, priorSummary.net, false],
              ["Est. Tax", taxEstimate?.annualTax ?? 0, priorTaxEstimate?.annualTax ?? 0, true],
            ].map(([label, cur, prev, invert]) => (
              <div key={label as string}>
                <p className="text-sm text-gray-500 dark:text-gray-400">{label}</p>
                <p className="text-lg font-bold">{formatMoney(Number(cur), currency)}</p>
                <DeltaBadge current={Number(cur)} prior={Number(prev)} currency={currency} invertColor={Boolean(invert)} />
              </div>
            ))}
          </div>
        </div>
      )}

      {taxEstimate && (
        <div className="mb-6 p-6 bg-white dark:bg-[#15203c] rounded-lg shadow">
          <h2 className="text-lg font-semibold mb-1">Estimated Tax Position (Nigeria PIT)</h2>
          <p className="text-xs text-gray-500 mb-1">
            {isEmployee
              ? "Employee model — PAYE-style consolidated relief (CRA + pension + NHF + NHIS)."
              : "Self-employed / freelancer model — gross receipts minus deductible expenses."}
            {" "}Based on Finance Act 2023 bands. Estimate only — not tax advice.
          </p>
          {isEmployee && (
            <p className="text-xs text-amber-600 dark:text-amber-400 mb-3">
              Pension, NHF and NHIS contributions aren&apos;t collected yet, so they&apos;re treated as ₦0 — taxable income (and tax) may be overstated. Add those details for a more accurate estimate.
            </p>
          )}

          {/* What you could have paid vs what deductibles save you (self-employed only) */}
          {taxWithoutDeductions && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mb-5">
            <div className="bg-red-50 dark:bg-red-900/10 border border-red-200 dark:border-red-800 rounded-lg p-4">
              <p className="text-xs text-gray-500 dark:text-gray-400 uppercase tracking-wide">Tax without deductions</p>
              <p className="text-xl font-bold text-red-600 dark:text-red-400">{formatMoney(taxWithoutDeductions.annualTax, currency)}</p>
              <p className="text-xs text-gray-500 mt-1">If every expense were non-deductible</p>
            </div>
            <div className="bg-green-50 dark:bg-green-900/10 border border-green-200 dark:border-green-800 rounded-lg p-4">
              <p className="text-xs text-gray-500 dark:text-gray-400 uppercase tracking-wide">Est. tax with deductions</p>
              <p className="text-xl font-bold text-green-600 dark:text-green-400">{formatMoney(taxEstimate.annualTax, currency)}</p>
              <p className="text-xs text-gray-500 mt-1">After {formatMoney(summary.deductible, currency)} in deductible expenses</p>
            </div>
            <div className="bg-primary-50 dark:bg-primary-900/10 border border-primary-200 dark:border-primary-800 rounded-lg p-4">
              <p className="text-xs text-gray-500 dark:text-gray-400 uppercase tracking-wide">You save</p>
              <p className="text-xl font-bold text-primary-600 dark:text-primary-400">{formatMoney(taxSaved, currency)}</p>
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

          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-4">
            <div>
              <p className="text-sm text-gray-500">Taxable Income</p>
              <p className="text-lg font-bold">{formatMoney(taxEstimate.taxableIncome, currency)}</p>
            </div>
            <div>
              <p className="text-sm text-gray-500">Est. Annual Tax</p>
              <p className="text-lg font-bold">{formatMoney(taxEstimate.annualTax, currency)}</p>
            </div>
            <div>
              <p className="text-sm text-gray-500">Est. Monthly</p>
              <p className="text-lg font-bold">{formatMoney(taxEstimate.monthlyTax, currency)}</p>
            </div>
            <div>
              <p className="text-sm text-gray-500">Effective Rate</p>
              <p className="text-lg font-bold">{(taxEstimate.effectiveRate * 100).toFixed(1)}%</p>
            </div>
          </div>
          {isEmployee ? (
            <p className="text-xs text-gray-500 dark:text-gray-400 mb-4">
              As an employee, tax is typically remitted monthly via PAYE by your employer — est. {formatMoney(taxEstimate.monthlyTax, currency)}/month.
            </p>
          ) : (
          <div className="mb-4">
            <h3 className="text-sm font-semibold mb-2">Quarterly remittance estimate (self-employed)</h3>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
              {quarterlyPayments(taxEstimate.annualTax, parseInt(endDate.slice(0, 4)) || undefined).map(q => (
                <div key={q.quarter} className="text-sm bg-gray-50 dark:bg-[#1a2540] rounded p-2">
                  <p className="font-medium">{q.quarter} ({q.period})</p>
                  <p>{formatMoney(q.amount, currency)}</p>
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
                  <li key={i} className="text-sm bg-gray-50 dark:bg-[#1a2540] rounded p-3">
                    <span className="font-medium">{o.title}</span>
                    {o.potentialSaving > 0 && (
                      <span className="ml-2 text-green-600 font-medium">
                        ~{formatMoney(o.potentialSaving, currency)} potential saving
                      </span>
                    )}
                    <p className="text-gray-500 mt-0.5">{o.detail}</p>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Legal disclaimer */}
          <div className="mt-5 pt-4 border-t border-gray-200 dark:border-gray-700">
            <div className="bg-amber-50 dark:bg-amber-900/10 border border-amber-300 dark:border-amber-700 rounded-lg p-4">
              <p className="text-sm font-semibold text-amber-800 dark:text-amber-300 mb-1">
                Important Disclaimer
              </p>
              <p className="text-xs text-amber-900 dark:text-amber-200 leading-relaxed">
                This report is an <strong>estimate generated by TAXwise software</strong> and is
                <strong> not a statutory tax return, tax assessment, or filing</strong> with the
                Federal Inland Revenue Service (FIRS) or any State Internal Revenue Service.
                TAXwise is not a licensed tax practitioner, accountant, or tax consultancy, and
                nothing on this page constitutes tax, legal, or financial advice. Nigerian tax law
                is complex and fact-specific — deductions, exemptions, and rates depend on your
                individual circumstances. <strong>You should have this report reviewed by a
                qualified tax professional or your tax authority before relying on it</strong> or
                making any payment, filing, or financial decision.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* VAT estimate — businesses only */}
      {vatEstimate && (
        <div className="mb-6 p-6 bg-white dark:bg-[#15203c] rounded-lg shadow">
          <h2 className="text-lg font-semibold mb-1">VAT Estimate (7.5%)</h2>
          <p className="text-xs text-gray-500 mb-4">
            Standard VAT rate under the Finance Act. Estimate only — assumes all income is standard-rated and expenses bear VAT.
          </p>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div className="bg-gray-50 dark:bg-[#1a2540] rounded-lg p-4">
              <p className="text-xs text-gray-500 dark:text-gray-400 uppercase tracking-wide">Output VAT</p>
              <p className="text-xl font-bold">{formatMoney(vatEstimate.outputVat, currency)}</p>
              <p className="text-xs text-gray-500 mt-1">7.5% on {formatMoney(summary.income, currency)} income</p>
            </div>
            <div className="bg-gray-50 dark:bg-[#1a2540] rounded-lg p-4">
              <p className="text-xs text-gray-500 dark:text-gray-400 uppercase tracking-wide">Input VAT</p>
              <p className="text-xl font-bold">{formatMoney(vatEstimate.inputVat, currency)}</p>
              <p className="text-xs text-gray-500 mt-1">7.5% on {formatMoney(summary.deductible, currency)} deductible expenses</p>
            </div>
            <div className="bg-primary-50 dark:bg-primary-900/10 border border-primary-200 dark:border-primary-800 rounded-lg p-4">
              <p className="text-xs text-gray-500 dark:text-gray-400 uppercase tracking-wide">Net VAT payable</p>
              <p className="text-xl font-bold text-primary-600 dark:text-primary-400">{formatMoney(vatEstimate.netVat, currency)}</p>
              <p className="text-xs text-gray-500 mt-1">Output − input</p>
            </div>
          </div>
          <p className="text-xs text-gray-500 dark:text-gray-400 mt-3">
            Input VAT is only recoverable if your business is <strong>VAT-registered</strong> (₦25m+ annual turnover or voluntary registration) and your suppliers charged VAT. Exempt supplies (e.g. some financial/educational services) don&apos;t attract output VAT.
          </p>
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
                  {t.type === "income" ? "+" : "-"}{formatMoney(Number(t.amount), currency)}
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
