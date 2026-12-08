import type { ReactNode } from "react";
import { SectionHeading } from "./ui";

const iconWrap =
  "flex size-12 items-center justify-center rounded-xl border border-[#2a333e] bg-[#1f252f] text-[#a585ff]";

const benefits: { title: string; description: string; icon: ReactNode }[] = [
  {
    title: "Auto-categorization",
    description: "Every transaction sorted into income, deductible or personal — automatically.",
    icon: (
      <svg viewBox="0 0 24 24" className="size-6" fill="none" aria-hidden="true">
        <path d="M4 6h16M4 12h10M4 18h13" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
        <circle cx="18" cy="12" r="2.2" stroke="currentColor" strokeWidth="1.6" />
      </svg>
    ),
  },
  {
    title: "Deductible radar",
    description: "Equipment, internet, home office and client costs flagged before you file.",
    icon: (
      <svg viewBox="0 0 24 24" className="size-6" fill="none" aria-hidden="true">
        <circle cx="12" cy="12" r="8" stroke="currentColor" strokeWidth="1.8" />
        <path d="m9 12 2 2 4-4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    ),
  },
  {
    title: "Tax estimates",
    description: "A live estimate of what you owe, updated as new statements come in.",
    icon: (
      <svg viewBox="0 0 24 24" className="size-6" fill="none" aria-hidden="true">
        <path d="M5 19V9m5 10V5m5 14v-7" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
        <path d="M4 19h16" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    title: "Receipt matching",
    description: "Snap or upload receipts and we match them to the right transactions.",
    icon: (
      <svg viewBox="0 0 24 24" className="size-6" fill="none" aria-hidden="true">
        <path d="M4 8V6a2 2 0 0 1 2-2h2m8 0h2a2 2 0 0 1 2 2v2m0 8v2a2 2 0 0 1-2 2h-2m-8 0H6a2 2 0 0 1-2-2v-2" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
        <path d="M8 12h8M8 16h5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    title: "Accountant sharing",
    description: "Send a private report link — your accountant sees exactly what you see.",
    icon: (
      <svg viewBox="0 0 24 24" className="size-6" fill="none" aria-hidden="true">
        <circle cx="12" cy="8" r="3.5" stroke="currentColor" strokeWidth="1.8" />
        <path d="M5 20c1.2-3.2 3.8-5 7-5s5.8 1.8 7 5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    title: "Multi-currency aware",
    description: "Income in NGN, GHS or KES — and USD payouts from Upwork and friends.",
    icon: (
      <svg viewBox="0 0 24 24" className="size-6" fill="none" aria-hidden="true">
        <circle cx="12" cy="12" r="8.5" stroke="currentColor" strokeWidth="1.8" />
        <path d="M3.5 12h17M12 3.5c2.4 2.3 3.6 5.2 3.6 8.5s-1.2 6.2-3.6 8.5c-2.4-2.3-3.6-5.2-3.6-8.5S9.6 5.8 12 3.5Z" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
      </svg>
    ),
  },
];

const Benefits = () => {
  return (
    <section className="bg-[#13171e] py-[90px] md:py-[120px] lg:py-[160px]">
      <div className="mx-auto max-w-[1290px] px-5">
        <div className="space-y-12 md:space-y-16">
          <SectionHeading
            badge="Why Taxwise"
            title="The boring parts of tax, handled."
            description="Freelancers don't hate taxes — they hate the shoebox of statements and the 2am spreadsheet panic. We remove both."
          />

          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:gap-6">
            {benefits.map((b) => (
              <article
                key={b.title}
                className="group rounded-[20px] border border-[#2a333e] bg-[#181d26] px-6 py-8 transition-all duration-300 hover:-translate-y-1.5 hover:border-[#864ffe]/50"
              >
                <span className={iconWrap}>{b.icon}</span>
                <div className="mt-6 space-y-2">
                  <h3 className="text-[18px] font-semibold text-[#fcfcfc]">{b.title}</h3>
                  <p className="text-[14px] leading-relaxed text-[#b5b5b9]">{b.description}</p>
                </div>
              </article>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};

export default Benefits;
