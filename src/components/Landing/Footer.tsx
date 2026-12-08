import React from "react";
import Link from "next/link";

const footerLink =
  "relative inline-block text-sm text-[#b5b5b9] transition-colors hover:text-white before:absolute before:bottom-0 before:left-0 before:h-px before:w-full before:origin-right before:scale-x-0 before:bg-[#a585ff] before:transition-transform before:duration-500 before:content-[''] hover:before:origin-left hover:before:scale-x-100";

const Footer: React.FC = () => {
  const currentYear = new Date().getFullYear();

  return (
    <footer className="border-t border-[#2a333e] bg-[#0d1017]">
      <div className="mx-auto max-w-[1290px] px-5 py-16">
        <div className="mb-14 grid grid-cols-1 gap-10 sm:grid-cols-2 lg:grid-cols-4">
          {/* Brand */}
          <div>
            <Link href="/" className="mb-5 inline-block">
              <span className="text-2xl font-bold tracking-tight text-white">
                Taxwise<span className="text-[#a585ff]">.</span>
              </span>
            </Link>
            <p className="max-w-[280px] text-sm leading-relaxed text-[#8b95a7]">
              Tax clarity for African freelancers. Upload statements, track
              deductibles and walk into filing season prepared.
            </p>
          </div>

          {/* Product */}
          <div>
            <h3 className="mb-5 text-sm font-semibold uppercase tracking-wider text-white">
              Product
            </h3>
            <ul className="space-y-3">
              <li><Link href="/#features" className={footerLink}>Features</Link></li>
              <li><Link href="/#how-it-works" className={footerLink}>How it works</Link></li>
              <li><Link href="/#pricing" className={footerLink}>Pricing</Link></li>
              <li><Link href="/#faq" className={footerLink}>FAQ</Link></li>
            </ul>
          </div>

          {/* Company */}
          <div>
            <h3 className="mb-5 text-sm font-semibold uppercase tracking-wider text-white">
              Company
            </h3>
            <ul className="space-y-3">
              <li><Link href="/privacy" className={footerLink}>Privacy Policy</Link></li>
              <li><Link href="/terms" className={footerLink}>Terms of Service</Link></li>
              <li><Link href="/auth/sign-in" className={footerLink}>Sign in</Link></li>
              <li><Link href="/auth/sign-up" className={footerLink}>Get started</Link></li>
            </ul>
          </div>

          {/* Contact */}
          <div>
            <h3 className="mb-5 text-sm font-semibold uppercase tracking-wider text-white">
              Contact
            </h3>
            <ul className="space-y-3 text-sm text-[#b5b5b9]">
              <li>hello@taxwise.ng</li>
              <li>Lagos, Nigeria</li>
            </ul>
          </div>
        </div>

        <div className="border-t border-[#2a333e] pt-8 text-center">
          <p className="text-sm text-[#8b95a7]">
            &copy; {currentYear} Taxwise. All rights reserved.
          </p>
          <p className="mt-2 text-xs text-[#5d6a7d]">
            Taxwise is a record-organization tool — not tax advice.
          </p>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
