import { SectionHeading } from "./ui";

/** Mini visual for card 1 — statement upload list. */
function UploadVisual() {
  const files = [
    { name: "GTBank statement — Mar.pdf", meta: "2.4 MB · 84 txns" },
    { name: "Paystack payouts — Q1.csv", meta: "860 KB · 132 txns" },
    { name: "Opay wallet export.xlsx", meta: "1.1 MB · 57 txns" },
  ];
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-center gap-2 rounded-xl border border-dashed border-[#864ffe]/50 bg-[#864ffe]/10 px-4 py-5">
        <svg viewBox="0 0 24 24" className="size-5 text-[#a585ff]" fill="none" aria-hidden="true">
          <path d="M12 16V4m0 0 4 4m-4-4-4 4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
        <span className="text-[13px] font-medium text-[#c3b1ff]">Drop statements — PDF, CSV, XLSX</span>
      </div>
      {files.map((f) => (
        <div
          key={f.name}
          className="flex items-center justify-between gap-3 rounded-xl border border-[#2a333e] bg-[#1f252f] px-4 py-3"
        >
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-[#864ffe]/15 text-[#a585ff]">
              <svg viewBox="0 0 24 24" className="size-4" fill="none" aria-hidden="true">
                <path d="M7 3h7l4 4v14H7V3Z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
                <path d="M14 3v4h4" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
              </svg>
            </span>
            <div className="min-w-0">
              <p className="truncate text-[13px] font-medium text-[#fcfcfc]">{f.name}</p>
              <p className="text-[11px] text-[#8b95a7]">{f.meta}</p>
            </div>
          </div>
          <span className="shrink-0 rounded-full bg-[#c6f56f]/10 px-2.5 py-1 text-[10px] font-medium text-[#c6f56f]">
            Categorized
          </span>
        </div>
      ))}
    </div>
  );
}

/** Mini visual for the green card — deductible categories with bars. */
function DeductibleVisual() {
  const rows = [
    { label: "Home office", amount: "₦412,000", pct: 82 },
    { label: "Internet & data", amount: "₦96,500", pct: 46 },
    { label: "Software subs", amount: "₦158,000", pct: 64 },
    { label: "Client meals", amount: "₦74,200", pct: 30 },
  ];
  return (
    <div className="w-full rounded-2xl bg-[#1a1a1c] px-6 py-7">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-[11px] uppercase tracking-wider text-white/50">Deductibles found</p>
          <p className="mt-1 text-2xl font-semibold text-[#c6f56f]">₦740,700</p>
        </div>
        <span className="rounded-full bg-[#c6f56f]/15 px-3 py-1 text-[11px] font-medium text-[#c6f56f]">
          Q1 · 2025
        </span>
      </div>
      <div className="mt-6 space-y-4">
        {rows.map((r) => (
          <div key={r.label}>
            <div className="mb-1.5 flex items-center justify-between text-[12px]">
              <span className="text-white/70">{r.label}</span>
              <span className="font-medium text-white">{r.amount}</span>
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-white/10">
              <div className="h-full rounded-full bg-[#c6f56f]" style={{ width: `${r.pct}%` }} />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/** Mini visual for card 3 — shareable tax report. */
function ReportVisual() {
  const checklist = ["Income summary", "Deductible schedule", "Estimated liability"];
  return (
    <div className="space-y-3">
      <div className="rounded-2xl border border-[#2a333e] bg-[#1f252f] px-6 py-7">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-[11px] uppercase tracking-wider text-[#8b95a7]">Estimated tax due</p>
            <p className="mt-1 text-[28px] font-semibold leading-none text-[#fcfcfc]">₦1,284,500</p>
            <p className="mt-1.5 text-[12px] text-[#b5b5b9]">For the 2024 tax year · PAYE + CIT preview</p>
          </div>
          <span className="rounded-full bg-[#864ffe]/15 px-3 py-1 text-[11px] font-medium text-[#c3b1ff]">
            Draft
          </span>
        </div>
        <div className="mt-5 h-1.5 overflow-hidden rounded-full bg-[#2a333e]">
          <div className="h-full w-[68%] rounded-full bg-gradient-to-r from-[#864ffe] to-[#83e7ee]" />
        </div>
        <p className="mt-2 text-[11px] text-[#8b95a7]">68% of required records attached</p>
      </div>
      <div className="rounded-2xl border border-[#2a333e] bg-[#1f252f] px-5 py-4">
        <div className="space-y-2.5">
          {checklist.map((item) => (
            <div key={item} className="flex items-center gap-3 text-[13px]">
              <svg viewBox="0 0 24 24" className="size-4 shrink-0" fill="none" aria-hidden="true">
                <path d="m5 12.5 4.5 4.5L19 7.5" stroke="#c6f56f" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              <span className="text-[#eaeceb]">{item}</span>
            </div>
          ))}
        </div>
        <div className="mt-4 flex items-center justify-between rounded-xl bg-[#0f1217] px-3.5 py-2.5">
          <span className="truncate text-[11px] text-[#8b95a7]">taxwise.ng/r/9f2k1x</span>
          <span className="text-[11px] font-medium text-[#a585ff]">Share link</span>
        </div>
      </div>
    </div>
  );
}

const features = [
  {
    title: "Upload any statement, get clean books",
    description:
      "Drop in bank statements, wallet exports and payout reports in PDF, CSV or XLSX — Taxwise extracts every transaction automatically.",
    visual: <UploadVisual />,
    accent: false,
  },
  {
    title: "Deductibles found while you sleep",
    description:
      "Our AI tags equipment, internet, home-office and client costs against Nigerian, Ghanaian and Kenyan tax rules — nothing slips through.",
    visual: <DeductibleVisual />,
    accent: true,
  },
  {
    title: "Estimates & reports you can share",
    description:
      "See what you owe before the deadline, export a filing-ready report, or send your accountant a private share link in one tap.",
    visual: <ReportVisual />,
    accent: false,
  },
];

const Features = () => {
  return (
    <section id="features" className="scroll-mt-20 bg-[#0f1217] py-[90px] md:py-[120px] lg:py-[160px]">
      <div className="mx-auto max-w-[1290px] px-5">
        <div className="flex flex-col items-center space-y-10 md:space-y-14">
          <SectionHeading
            badge="Features"
            title="Everything between your statements and a filed return."
            description="One calm workspace that turns scattered payment records into a clear picture of your income, deductions and tax position."
          />

          <div className="flex w-full flex-col items-stretch justify-center gap-6 xl:flex-row xl:gap-8">
            {features.map((f, idx) => (
              <article
                key={f.title}
                className={`flex w-full max-w-[420px] flex-col rounded-[20px] px-6 py-8 sm:px-8 ${
                  f.accent
                    ? "bg-[#c6f56f] text-[#1a1a1c]"
                    : "border border-[#2a333e] bg-[#181d26]"
                } ${idx === 1 ? "xl:-translate-y-4" : ""}`}
              >
                <div className="space-y-3">
                  <h3
                    className={`text-[22px] font-semibold leading-snug tracking-[-0.01em] ${
                      f.accent ? "text-[#1a1a1c]" : "text-[#fcfcfc]"
                    }`}
                  >
                    {f.title}
                  </h3>
                  <p className={`text-[14px] leading-relaxed ${f.accent ? "text-[#1a1a1c]/70" : "text-[#b5b5b9]"}`}>
                    {f.description}
                  </p>
                </div>
                <div className="mt-auto pt-8">{f.visual}</div>
              </article>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};

export default Features;
