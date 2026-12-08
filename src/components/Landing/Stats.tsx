"use client";

import React, { useEffect, useRef, useState } from "react";
import { SectionHeading } from "./ui";

const stats = [
  { value: 12, suffix: "k+", label: "Freelancers & accountants on Taxwise", decimals: 0 },
  { value: 480, prefix: "₦", suffix: "M+", label: "In deductions flagged for clients", decimals: 0 },
  { value: 98.2, suffix: "%", label: "Transaction categorization accuracy", decimals: 1 },
  { value: 3, suffix: "", label: "African markets supported — NG, GH, KE", decimals: 0 },
];

function Counter({
  value,
  prefix = "",
  suffix = "",
  decimals = 0,
  started,
}: {
  value: number;
  prefix?: string;
  suffix?: string;
  decimals?: number;
  started: boolean;
}) {
  const [display, setDisplay] = useState(0);

  useEffect(() => {
    if (!started) return;
    const duration = 1600;
    const start = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      const t = Math.min((now - start) / duration, 1);
      const eased = 1 - Math.pow(1 - t, 3);
      setDisplay(value * eased);
      if (t < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [started, value]);

  const formatted = display.toLocaleString("en-NG", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });

  return (
    <span className="text-[#fcfcfc]">
      {prefix}
      {formatted}
      {suffix}
    </span>
  );
}

const Stats = () => {
  const ref = useRef<HTMLDivElement>(null);
  const [started, setStarted] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setStarted(true);
          observer.disconnect();
        }
      },
      { threshold: 0.3 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <section className="bg-[#13171e] py-[90px] md:py-[120px]">
      <div className="mx-auto max-w-[1290px] px-5">
        <div className="flex flex-col items-center gap-12 lg:flex-row lg:justify-between lg:gap-8">
          <div className="max-w-[560px]">
            <SectionHeading
              align="left"
              badge="By the numbers"
              title="Tax clarity is already working for thousands."
              description="From first-time filers to accounting firms, Taxwise keeps income, deductions and estimates in one honest place."
            />
          </div>

          <div ref={ref} className="grid w-full max-w-[720px] grid-cols-1 gap-5 sm:grid-cols-2">
            {stats.map((s) => (
              <div
                key={s.label}
                className="rounded-[20px] border border-[#2a333e] bg-[#181d26] p-7"
              >
                <p className="text-[34px] font-semibold leading-none tracking-tight sm:text-[40px]">
                  <Counter
                    value={s.value}
                    prefix={s.prefix}
                    suffix={s.suffix}
                    decimals={s.decimals}
                    started={started}
                  />
                </p>
                <p className="mt-3 text-[13px] leading-snug text-[#b5b5b9]">{s.label}</p>
              </div>
            ))}
          </div>
        </div>
        <p className="mt-8 text-center text-[11px] text-[#5d6a7d] lg:text-left">
          Figures are illustrative of early traction.
        </p>
      </div>
    </section>
  );
};

export default Stats;
