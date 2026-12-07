"use client";

import React from "react";
import { quarterlyPayments } from "@/lib/tax/nigeria";
import { TaxDisclaimerLine } from "@/components/Common/TaxDisclaimer";

// Shows the next upcoming quarterly PIT deadline for self-employed taxpayers.
const TaxDeadlineBanner: React.FC = () => {
  const payments = quarterlyPayments(0, new Date().getFullYear());
  const now = new Date();
  const next = payments.find(q => new Date(q.dueDate) >= now) || payments[0];
  const daysLeft = Math.ceil((new Date(next.dueDate).getTime() - now.getTime()) / 864e5);

  return (
    <div className="mb-[30px] p-4 bg-primary-50 dark:bg-primary-900/20 border border-primary-200 dark:border-primary-800 rounded-lg flex items-center justify-between">
      <div>
        <p className="text-sm font-semibold text-primary-700 dark:text-primary-300">
          Next quarterly PIT deadline: {next.quarter} ({next.period})
        </p>
        <p className="text-xs text-primary-600 dark:text-primary-400">
          Due {new Date(next.dueDate).toLocaleDateString('en-NG', { day: 'numeric', month: 'long', year: 'numeric' })}
          {daysLeft <= 30 && daysLeft > 0 && ` — ${daysLeft} day${daysLeft === 1 ? '' : 's'} left`}
        </p>
        <TaxDisclaimerLine className="mt-1 text-primary-500 dark:text-primary-500/70" />
      </div>
      <a href="/dashboard/reports" className="text-sm font-medium text-primary-600 dark:text-primary-400 hover:underline whitespace-nowrap">
        View estimate →
      </a>
    </div>
  );
};

export default TaxDeadlineBanner;
