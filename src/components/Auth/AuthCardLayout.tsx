import React from "react";
import Link from "next/link";

interface AuthCardLayoutProps {
  children: React.ReactNode;
}

const AuthCardLayout: React.FC<AuthCardLayoutProps> = ({ children }) => {
  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center bg-[#0f1217] px-5 py-12">
      {/* Ambient glow */}
      <div className="pointer-events-none absolute -top-40 left-1/2 h-[380px] w-[620px] -translate-x-1/2 rounded-full bg-[#864ffe]/15 blur-[120px]" />
      <div className="pointer-events-none absolute -bottom-40 left-1/2 h-[300px] w-[500px] -translate-x-1/2 rounded-full bg-[#6d1fe2]/10 blur-[120px]" />

      <Link href="/" className="relative z-[1] mb-8 inline-flex items-center gap-2">
        <span className="flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-br from-[#a585ff] to-[#7c31f6] text-base font-bold text-white">
          T
        </span>
        <span className="text-xl font-bold text-white tracking-tight">
          Taxwise<span className="text-[#a585ff]">.</span>
        </span>
      </Link>

      <div className="relative z-[1] w-full max-w-[420px] rounded-2xl border border-[#2a333e] bg-[#181d26] p-6 sm:p-8 shadow-[0_24px_60px_rgba(0,0,0,0.35)]">
        {children}
      </div>
    </div>
  );
};

export default AuthCardLayout;
