"use client";

import React from "react";
import Image from "next/image";
import LoadingLink from "@/components/Layout/LoadingLink";

const HeroBanner: React.FC = () => {
  return (
    <section className="relative overflow-hidden bg-[#0f1217] pb-24 pt-[160px] md:pb-32 md:pt-[200px]">
      {/* Ambient glows */}
      <div className="pointer-events-none absolute -top-40 left-1/2 h-[500px] w-[800px] -translate-x-1/2 rounded-full bg-[#864ffe]/20 blur-[140px]" />
      <div className="pointer-events-none absolute right-[-120px] top-40 h-[300px] w-[300px] rounded-full bg-[#83e7ee]/10 blur-[120px]" />
      <div className="pointer-events-none absolute left-[-120px] top-64 h-[300px] w-[300px] rounded-full bg-[#c6f56f]/10 blur-[120px]" />

      <div className="relative z-[1] mx-auto max-w-[1290px] px-5">
        <div className="mx-auto max-w-[880px] text-center">
          {/* Badge */}
          <span className="mb-6 inline-flex items-center gap-2 rounded-full border border-[#2a333e] bg-[#1f252f]/80 px-4 py-1.5 text-xs font-medium text-[#c3b1ff] backdrop-blur">
            <span className="h-1.5 w-1.5 rounded-full bg-[#c6f56f]" />
            Built for Nigerian freelancers &amp; SMEs
          </span>

          <h1 className="mb-5 text-4xl font-semibold leading-[1.08] tracking-tight text-white md:text-6xl lg:text-[68px]">
            Find every possible{" "}
            <span className="bg-gradient-to-r from-[#a585ff] via-[#864ffe] to-[#23eed6] bg-clip-text text-transparent">
              tax deduction
            </span>
            .
          </h1>

          <p className="mx-auto mb-10 max-w-[640px] text-base leading-relaxed text-[#b5b5b9] md:text-lg">
            Taxwise automatically analyzes your bank statements (CSV or PDF), identifies all potential deductible expenses, and generates the reports you need to file your taxes with confidence.
          </p>

          <div className="flex flex-col items-center justify-center gap-4 sm:flex-row">
            <LoadingLink
              href="/auth/sign-up"
              className="inline-flex items-center rounded-full bg-[#864ffe] px-7 py-3.5 text-sm font-semibold text-white shadow-[0_8px_30px_rgba(134,79,254,0.35)] transition-all duration-300 hover:bg-[#7c31f6] hover:shadow-[0_8px_40px_rgba(134,79,254,0.5)]"
            >
              Analyze Your Statements for Free
            </LoadingLink>
            <LoadingLink
              href="#how-it-works"
              className="inline-flex items-center rounded-full border border-[#2a333e] bg-[#1f252f]/60 px-7 py-3.5 text-sm font-semibold text-[#eaeceb] backdrop-blur transition-all duration-300 hover:border-[#a585ff]/50 hover:bg-[#1f252f]"
            >
              See How It Works
            </LoadingLink>
          </div>

          <p className="mt-6 text-xs text-[#8b95a7]">
            No credit card required · Estimates only — not tax advice
          </p>
        </div>

        {/* Product shot */}
        <div className="relative mx-auto mt-16 max-w-[1100px] md:mt-24">
          <div className="absolute -inset-x-8 -top-8 h-40 bg-gradient-to-b from-[#864ffe]/25 to-transparent blur-2xl" />
          <div className="relative overflow-hidden rounded-2xl border border-[#2a333e] bg-[#181d26] shadow-[0_40px_120px_rgba(0,0,0,0.6)]">
            <div className="flex items-center gap-2 border-b border-[#2a333e] px-4 py-3">
              <span className="h-2.5 w-2.5 rounded-full bg-[#ff6d57]" />
              <span className="h-2.5 w-2.5 rounded-full bg-[#f9eb57]" />
              <span className="h-2.5 w-2.5 rounded-full bg-[#c6f56f]" />
              <span className="ml-3 text-xs text-[#8b95a7]">app.taxwise.ng/dashboard</span>
            </div>
            <Image
              src="/images/banner.jpg"
              className="block w-full"
              alt="Taxwise dashboard preview"
              width={1284}
              height={643}
              priority
            />
          </div>
        </div>
      </div>
    </section>
  );
};

export default HeroBanner;
