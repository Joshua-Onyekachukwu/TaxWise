import React from "react";

export const TAXWISE_DISCLAIMER_TEXT =
  "TAXwise is a record-organization tool — it is NOT a tax authority and is NOT a licensed tax practitioner, accountant, or tax consultant. " +
  "All figures and estimates shown are for planning purposes only and are not a statutory tax return, assessment, or filing. " +
  "Nothing on this page constitutes tax, legal, or financial advice. " +
  "You MUST have your tax officer or accountant review these records and filings before relying on them or making any payment, filing, or financial decision.";

/** Prominent amber disclaimer box — safe to print (no print:hidden).
 *  Pass `text` to override with a jurisdiction-specific disclaimer. */
export const TaxDisclaimerBox: React.FC<{ text?: string }> = ({ text }) => (
  <div className="bg-amber-50 dark:bg-amber-900/10 border border-amber-300 dark:border-amber-700 rounded-lg p-4">
    <p className="text-sm font-semibold text-amber-800 dark:text-amber-300 mb-1">
      Important Disclaimer
    </p>
    <p className="text-xs text-amber-900 dark:text-amber-200 leading-relaxed">
      {text ?? TAXWISE_DISCLAIMER_TEXT}
    </p>
  </div>
);

/** Subtle one-line disclaimer for pages that show tax figures. */
export const TaxDisclaimerLine: React.FC<{ className?: string }> = ({ className = "" }) => (
  <p className={`text-xs text-gray-500 dark:text-gray-400 ${className}`.trim()}>
    Estimates only — not tax advice. Have a tax professional review.
  </p>
);
