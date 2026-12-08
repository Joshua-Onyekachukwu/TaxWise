"use client";

import React, { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";

const navLinks = [
  { label: "Features", href: "/#features" },
  { label: "How it works", href: "/#how-it-works" },
  { label: "Pricing", href: "/#pricing" },
];

const Navbar: React.FC = () => {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const pathname = usePathname();

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Close mobile menu on route change
  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  return (
    <header
      className={`fixed inset-x-0 top-0 z-[60] transition-all duration-300 ${
        scrolled || open
          ? "border-b border-[#2a333e]/70 bg-[#0f1217]/85 backdrop-blur-xl"
          : "border-b border-transparent bg-transparent"
      }`}
    >
      <div className="mx-auto flex h-[72px] max-w-[1290px] items-center justify-between px-5">
        {/* Logo */}
        <Link href="/" className="inline-block" aria-label="Taxwise home">
          <Image
            src="/images/white-logo.svg"
            alt="Taxwise"
            width={130}
            height={30}
            className="hidden h-7 w-auto sm:block"
            priority
          />
          <Image
            src="/images/logo-icon.svg"
            alt="Taxwise"
            width={30}
            height={30}
            className="block size-[30px] sm:hidden"
            priority
          />
        </Link>

        {/* Desktop nav */}
        <nav className="hidden items-center gap-9 lg:flex" aria-label="Primary">
          {navLinks.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="text-sm font-medium text-[#b5b5b9] transition-colors hover:text-white"
            >
              {link.label}
            </Link>
          ))}
        </nav>

        {/* Auth buttons */}
        <div className="hidden items-center gap-5 lg:flex">
          <Link
            href="/auth/sign-in"
            className="text-sm font-medium text-[#b5b5b9] transition-colors hover:text-white"
          >
            Sign in
          </Link>
          <Link
            href="/auth/sign-up"
            className="inline-flex items-center rounded-full bg-[#864ffe] px-5 py-2.5 text-sm font-medium text-white shadow-[0_1px_2px_rgba(0,0,0,0.3)] transition-all duration-300 hover:bg-[#7c31f6] hover:shadow-[0_0_24px_rgba(134,79,254,0.35)]"
          >
            Get started
          </Link>
        </div>

        {/* Mobile controls */}
        <div className="flex items-center gap-3 lg:hidden">
          <Link
            href="/auth/sign-up"
            className="inline-flex items-center rounded-full bg-[#864ffe] px-4 py-2 text-[13px] font-medium text-white"
          >
            Get started
          </Link>
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-label={open ? "Close menu" : "Open menu"}
            aria-expanded={open}
            className="flex size-10 items-center justify-center rounded-full border border-[#2a333e] text-[#eaeceb]"
          >
            {open ? (
              <svg viewBox="0 0 24 24" className="size-5" fill="none" aria-hidden="true">
                <path d="M6 6l12 12M18 6 6 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              </svg>
            ) : (
              <svg viewBox="0 0 24 24" className="size-5" fill="none" aria-hidden="true">
                <path d="M4 7h16M4 12h16M4 17h16" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              </svg>
            )}
          </button>
        </div>
      </div>

      {/* Mobile menu */}
      <div
        className={`overflow-hidden transition-[max-height] duration-300 ease-in-out lg:hidden ${
          open ? "max-h-[420px] border-t border-[#2a333e]/70" : "max-h-0"
        }`}
      >
        <nav className="flex flex-col gap-1 px-5 py-4" aria-label="Mobile">
          {navLinks.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="rounded-xl px-3 py-3 text-[15px] font-medium text-[#eaeceb] transition-colors hover:bg-[#181d26]"
            >
              {link.label}
            </Link>
          ))}
          <Link
            href="/auth/sign-in"
            className="mt-2 rounded-xl px-3 py-3 text-[15px] font-medium text-[#b5b5b9] transition-colors hover:bg-[#181d26] hover:text-white"
          >
            Sign in
          </Link>
        </nav>
      </div>
    </header>
  );
};

export default Navbar;
