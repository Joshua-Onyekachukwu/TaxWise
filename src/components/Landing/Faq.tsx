"use client";

import React, { useState } from "react";
import { SectionHeading } from "./ui";

const faqs = [
  {
    q: "Is Taxwise tax advice?",
    a: "No. Taxwise is a record-organization and estimation tool. It categorizes your transactions, tracks potential deductibles and produces reports you can hand to a qualified accountant or tax professional in your country.",
  },
  {
    q: "Which countries and currencies are supported?",
    a: "Taxwise currently supports freelancers in Nigeria (NGN), Ghana (GHS) and Kenya (KES), with awareness of USD payouts from platforms like Upwork, Payoneer and Wise.",
  },
  {
    q: "What file formats can I upload?",
    a: "Bank statements and wallet exports in PDF, CSV and XLSX work best. You can also upload receipts and invoices as images or PDFs — we match them to transactions automatically.",
  },
  {
    q: "How does the tax estimate work?",
    a: "As transactions are categorized, Taxwise applies the tax rules and thresholds relevant to your market and updates a live estimate of your position. It is an estimate for planning — always confirm with your accountant before filing.",
  },
  {
    q: "Can my accountant see my data?",
    a: "Only if you choose. Pro and Business plans include shareable report links — private, revocable links that show your categorized books and reports without exposing raw statements.",
  },
];

const Faq = () => {
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  return (
    <section id="faq" className="scroll-mt-20 bg-[#0f1217] py-[90px] md:py-[120px] lg:py-[160px]">
      <div className="mx-auto max-w-[1290px] px-5">
        <div className="mx-auto max-w-[760px]">
          <SectionHeading
            badge="FAQ"
            title="Questions freelancers ask us."
            description="Can't find your answer? Write to hello@taxwise.ng — a human replies."
          />

          <div className="mt-12 space-y-4">
            {faqs.map((faq, i) => {
              const open = openIndex === i;
              return (
                <div
                  key={faq.q}
                  className={`overflow-hidden rounded-[20px] border transition-colors duration-300 ${
                    open ? "border-[#864ffe]/50 bg-[#181d26]" : "border-[#2a333e] bg-[#13171e]"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setOpenIndex(open ? null : i)}
                    aria-expanded={open}
                    className="flex w-full items-center justify-between gap-4 px-6 py-5 text-left"
                  >
                    <span className="text-[15px] font-medium text-[#fcfcfc] sm:text-base">
                      {faq.q}
                    </span>
                    <span
                      className={`flex size-8 shrink-0 items-center justify-center rounded-full border transition-transform duration-300 ${
                        open
                          ? "rotate-45 border-[#864ffe]/60 text-[#c3b1ff]"
                          : "border-[#2a333e] text-[#b5b5b9]"
                      }`}
                    >
                      <svg viewBox="0 0 24 24" className="size-4" fill="none" aria-hidden="true">
                        <path d="M12 5v14M5 12h14" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                      </svg>
                    </span>
                  </button>
                  <div
                    className={`grid transition-[grid-template-rows] duration-300 ease-in-out ${
                      open ? "grid-rows-[1fr]" : "grid-rows-[0fr]"
                    }`}
                  >
                    <div className="overflow-hidden">
                      <p className="px-6 pb-6 text-[14px] leading-relaxed text-[#b5b5b9]">{faq.a}</p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
};

export default Faq;
