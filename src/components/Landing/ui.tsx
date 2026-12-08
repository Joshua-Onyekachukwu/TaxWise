import Link from "next/link";
import type { ReactNode } from "react";

/**
 * Shared building blocks for the landing page, recreating the Nexsas
 * template design language (analytics-reporting pack) in Tailwind using the
 * app's dark Nexsas palette. Everything is dark-first: html already carries
 * the `dark` class.
 */

export function Container({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={`mx-auto w-full max-w-[1290px] px-5 ${className}`}>
      {children}
    </div>
  );
}

/** Pill badge — mirrors the template's `.badge.badge-green` dark variant. */
export function Badge({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={`inline-block rounded-full bg-[#c6f56f]/10 px-5 py-1.5 text-[13px] font-normal text-[#c6f56f] backdrop-blur-sm ${className}`}
    >
      {children}
    </span>
  );
}

/** Centered (or left-aligned) section heading: badge + h2 + description. */
export function SectionHeading({
  badge,
  title,
  description,
  align = "center",
  className = "",
}: {
  badge: string;
  title: ReactNode;
  description?: string;
  align?: "center" | "left";
  className?: string;
}) {
  const centered = align === "center";
  return (
    <div
      className={`space-y-5 ${centered ? "mx-auto max-w-[810px] text-center" : "max-w-[736px] text-left"} ${className}`}
    >
      <Badge className={centered ? "mb-3 md:mb-4" : "mb-3"}>{badge}</Badge>
      <div className="space-y-3">
        <h2 className="text-balance font-medium tracking-[-0.02em] text-[#fcfcfc] text-[1.75rem] leading-[1.15] sm:text-4xl lg:text-[2.75rem] lg:leading-[1.15]">
          {title}
        </h2>
        {description ? (
          <p className="text-[15px] leading-relaxed text-[#b5b5b9] sm:text-base">
            {description}
          </p>
        ) : null}
      </div>
    </div>
  );
}

type ButtonVariant = "primary" | "ghost" | "green";

const buttonBase =
  "group relative inline-flex items-center justify-center gap-2 overflow-hidden rounded-full px-7 py-3 text-sm font-medium transition-all duration-300 hover:scale-[1.03] active:scale-[0.98]";

const buttonVariants: Record<ButtonVariant, string> = {
  primary:
    "bg-[#864ffe] text-white shadow-[0_8px_24px_-8px_rgba(134,79,254,0.6)] hover:bg-[#7c31f6]",
  ghost:
    "border border-[#2a333e] bg-[#181d26]/60 text-[#eaeceb] backdrop-blur-sm hover:border-[#864ffe]/60 hover:text-white",
  green: "bg-[#c6f56f] text-[#1a1a1c] hover:bg-[#d8ff85]",
};

/** Pill CTA button in the template's `btn` style. */
export function CtaButton({
  href,
  children,
  variant = "primary",
  className = "",
}: {
  href: string;
  children: ReactNode;
  variant?: ButtonVariant;
  className?: string;
}) {
  return (
    <Link href={href} className={`${buttonBase} ${buttonVariants[variant]} ${className}`}>
      <span className="inline-block">{children}</span>
      <svg
        className="size-4 transition-transform duration-300 group-hover:translate-x-1"
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden="true"
      >
        <path
          d="M5 12h14m0 0-6-6m6 6-6 6"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </Link>
  );
}

/** Small check icon used in feature lists. */
export function CheckIcon({ className = "size-5" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="m5 12.5 4.5 4.5L19 7.5"
        stroke="#c6f56f"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
