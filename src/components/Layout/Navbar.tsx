"use client";

import React from "react";
import Image from "next/image";
import LoadingLink from "@/components/Layout/LoadingLink";

const Navbar: React.FC = () => {
  return (
    <header className="fixed top-0 left-0 right-0 z-[50] border-b border-[#2a333e]/60 bg-[#0f1217]/80 backdrop-blur-xl">
      <div className="mx-auto max-w-[1290px] px-5">
        <div className="flex h-[72px] items-center justify-between">
          
          {/* Logo */}
          <LoadingLink href="/" className="inline-block">
            <Image
              src="/images/white-logo.svg"
              alt="Taxwise logo"
              width={120}
              height={28}
              className="hidden lg:block"
            />
            <Image
              src="/images/logo-icon.svg"
              alt="Taxwise logo"
              width={28}
              height={28}
              className="block lg:hidden"
            />
          </LoadingLink>

          {/* Navigation Links (Desktop) */}
          <nav className="hidden lg:flex items-center gap-8">
            <LoadingLink href="#features" className="text-sm font-medium text-[#b5b5b9] transition-colors hover:text-white">
              Features
            </LoadingLink>
            <LoadingLink href="#how-it-works" className="text-sm font-medium text-[#b5b5b9] transition-colors hover:text-white">
              How it Works
            </LoadingLink>
            <LoadingLink href="#pricing" className="text-sm font-medium text-[#b5b5b9] transition-colors hover:text-white">
              Pricing
            </LoadingLink>
          </nav>

          {/* Auth Buttons */}
          <div className="flex items-center gap-4">
            <LoadingLink
              href="/auth/sign-in"
              className="hidden md:inline-block text-sm font-medium text-[#b5b5b9] transition-colors hover:text-white"
            >
              Sign In
            </LoadingLink>
            
            <LoadingLink
              href="/auth/sign-up"
              className="inline-flex items-center rounded-full bg-[#864ffe] px-5 py-2.5 text-sm font-medium text-white shadow-[0_1px_2px_rgba(0,0,0,0.3)] transition-all duration-300 hover:bg-[#7c31f6] hover:shadow-[0_0_24px_rgba(134,79,254,0.35)]"
            >
              Get Started
            </LoadingLink>
          </div>

        </div>
      </div>
    </header>
  );
};

export default Navbar;
