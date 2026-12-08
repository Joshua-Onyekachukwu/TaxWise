import React from "react";
import Image from "next/image";
import Link from "next/link";

interface AuthSplitLayoutProps {
  children: React.ReactNode;
  tagline: string;
}

const BRAND_BULLETS = [
  {
    icon: "upload_file",
    title: "Upload bank statements & receipts",
    description: "PDFs, CSVs and images — Taxwise reads them all.",
  },
  {
    icon: "auto_awesome",
    title: "AI-powered tax categorization",
    description: "Transactions are sorted into deductible categories automatically.",
  },
  {
    icon: "receipt_long",
    title: "VAT & deduction tracking",
    description: "Know exactly what you can claim before filing season.",
  },
];

const BrandContent = ({ compact = false }: { compact?: boolean }) => (
  <>
    <Link href="/" className="inline-flex items-center gap-2">
      <span
        className={`flex items-center justify-center rounded-full bg-white/15 backdrop-blur text-white font-bold ${
          compact ? "h-9 w-9 text-sm" : "h-11 w-11 text-lg"
        }`}
      >
        T
      </span>
      <span className={`font-bold text-white tracking-tight ${compact ? "text-lg" : "text-2xl"}`}>
        Taxwise<span className="text-purple-200">.</span>
      </span>
    </Link>
    <p className={`text-white/80 font-medium ${compact ? "text-sm" : "text-base"}`}>
      {compact ? "Stress-free taxes, sorted." : "Stress-free taxes, sorted for you."}
    </p>
  </>
);

const AuthSplitLayout: React.FC<AuthSplitLayoutProps> = ({ children, tagline }) => {
  return (
    <div className="min-h-screen bg-[#0f1217] lg:grid lg:grid-cols-2">
      {/* Brand panel — desktop */}
      <aside
        className="relative hidden lg:flex flex-col justify-between overflow-hidden p-12 xl:p-16"
        style={{ background: "linear-gradient(135deg, #4a1599 0%, #864ffe 55%, #6d1fe2 100%)" }}
      >
        {/* Glow decorations */}
        <div className="absolute -top-24 -left-24 h-[420px] w-[420px] rounded-full bg-white opacity-[0.07] blur-3xl" />
        <div className="absolute -bottom-32 -right-24 h-[460px] w-[460px] rounded-full bg-[#c3b1ff] opacity-20 blur-3xl" />
        <div className="absolute top-1/3 right-10 h-40 w-40 rounded-full border border-white/15" />
        <div className="absolute top-1/3 right-10 h-56 w-56 rounded-full border border-white/10 translate-x-8 translate-y-8" />

        <div className="relative z-[1]">
          <BrandContent />
        </div>

        <div className="relative z-[1] max-w-[460px]">
          <h2 className="text-3xl xl:text-4xl font-bold text-white leading-tight mb-4">
            {tagline}
          </h2>
          <ul className="space-y-5">
            {BRAND_BULLETS.map((bullet) => (
              <li key={bullet.title} className="flex items-start gap-4">
                <span className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/15 backdrop-blur">
                  <i className="material-symbols-outlined text-white !text-[20px]">{bullet.icon}</i>
                </span>
                <div>
                  <p className="text-white font-semibold text-sm">{bullet.title}</p>
                  <p className="text-white/70 text-sm leading-relaxed">{bullet.description}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>

        <div className="relative z-[1] text-white/60 text-xs">
          © {new Date().getFullYear()} Taxwise. All rights reserved.
        </div>
      </aside>

      {/* Form panel */}
      <main className="relative flex flex-col items-center justify-center px-5 py-10 sm:px-8 lg:px-12">
        {/* Subtle glow on the form side */}
        <div className="pointer-events-none absolute -top-40 left-1/2 h-[380px] w-[620px] -translate-x-1/2 rounded-full bg-[#864ffe]/15 blur-[120px]" />

        {/* Mobile brand header */}
        <div className="relative z-[1] mb-8 flex flex-col items-center gap-1 text-center lg:hidden">
          <BrandContent compact />
        </div>

        <div className="relative z-[1] w-full max-w-[440px]">{children}</div>
      </main>
    </div>
  );
};

export default AuthSplitLayout;
