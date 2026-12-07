// Kenya income tax estimation — Income Tax Act (Cap. 470) PAYE resident
// individual brackets and KRA iTax conventions.
// MVP estimator: annual progressive bands on taxable income after reliefs,
// PAYE-style for employees and deductible-expense treatment for self-employed.
// These are APPROXIMATIONS for estimation only — NOT tax advice.

import type { TaxBand, TaxEngine, TaxEstimate, VatEstimate, RemittancePeriod } from "../types";

// ---------------------------------------------------------------------------
// Bands (annual, KES, applied to TAXABLE income after reliefs)
// ---------------------------------------------------------------------------
// Standard KRA resident individual monthly bands annualized:
//   first KES 24,000/mo @10%, 24,001–32,333/mo @25%, 32,333–500,000/mo @30%,
//   then 32.5% / 34% / 35% on higher monthly tranches up to KES 9.6m/yr,
//   KES 12m/yr+. The figures below are the annual equivalents used by KRA
//   PAYE returns (per the Income Tax (PAYE) Rules). Documented approximation —
//   thresholds are rounded to whole-KES annual amounts.
export const KENYA_ANNUAL_BANDS: TaxBand[] = [
  { min: 0,          max: 288_000,    rate: 0.10  },
  { min: 288_000,    max: 388_000,    rate: 0.25  },
  { min: 388_000,    max: 6_000_000,  rate: 0.30  },
  { min: 6_000_000,  max: 9_600_000,  rate: 0.325 },
  { min: 9_600_000,  max: 12_000_000, rate: 0.34  },
  { min: 12_000_000, max: Infinity,   rate: 0.35  },
];

export const KENYA_VAT_RATE = 0.16; // standard VAT rate

// Personal relief: KES 2,400/month = KES 28,800/year (statutory, Income Tax Act).
const PERSONAL_RELIEF_ANNUAL = 28_800;

// NHIF (National Hospital Insurance Fund): ~2.75% of gross, capped at
// KES 900/month → KES 10,800/year cap. APPROXIMATION.
const NHIF_RATE = 0.0275;
const NHIF_ANNUAL_CAP = 900 * 12;

// NSSF (employee contribution): 6% of pensionable pay (lower earnings limit
// KES 6,000/mo to upper earnings limit KES 36,000/mo in the 2023+ rates).
// We model the uncapped 6% and cap at UEL: 36,000 × 12 × 6% = KES 25,920/yr.
// APPROXIMATION — rates change periodically via Sessional Paper.
const NSSF_RATE = 0.06;
const NSSF_ANNUAL_CAP = 36_000 * 12 * NSSF_RATE;

/** Tax due on a given taxable amount within a band set. */
export function kenyaTaxOnAmount(taxable: number, bands: TaxBand[] = KENYA_ANNUAL_BANDS): number {
  if (taxable <= 0) return 0;
  let tax = 0;
  for (const band of bands) {
    if (taxable <= band.min) break;
    const slice = Math.min(taxable, band.max) - band.min;
    if (slice > 0) tax += slice * band.rate;
  }
  return tax;
}

export function kenyaMarginalRateFor(taxable: number): number {
  for (const band of KENYA_ANNUAL_BANDS) {
    if (taxable <= band.max) return band.rate;
  }
  return KENYA_ANNUAL_BANDS[KENYA_ANNUAL_BANDS.length - 1].rate;
}

function toEstimate(grossIncome: number, reliefs: number, taxableIncome: number): TaxEstimate {
  const annualTax = kenyaTaxOnAmount(taxableIncome);
  return {
    grossIncome,
    reliefs,
    taxableIncome,
    annualTax,
    monthlyTax: annualTax / 12,
    effectiveRate: grossIncome > 0 ? annualTax / grossIncome : 0,
    marginalRate: kenyaMarginalRateFor(taxableIncome),
  };
}

export const kenyaEngine: TaxEngine = {
  config: {
    code: "KE",
    name: "Kenya",
    currency: "KES",
    currencySymbol: "KSh",
    taxAuthority: "KRA",
    vatRate: KENYA_VAT_RATE,
    remittanceCadence: "monthly",
    bands: KENYA_ANNUAL_BANDS,
  },

  // Self-employed: business profits = receipts − deductible expenses, less
  // personal relief. KRA expects self-employed persons to keep records and
  // remit via iTax (installment/advance tax or quarterly-ish filing).
  estimateSelfEmployed: (grossReceipts, deductibleExpenses) => {
    const profits = Math.max(0, grossReceipts - deductibleExpenses);
    const taxableIncome = Math.max(0, profits - PERSONAL_RELIEF_ANNUAL);
    return toEstimate(grossReceipts, deductibleExpenses + PERSONAL_RELIEF_ANNUAL, taxableIncome);
  },

  // Employee: gross − (personal relief + NHIF + NSSF employee share).
  // pensionContribution/nhisContribution inputs override the computed defaults
  // when provided; nhfContribution is accepted for interface parity and added
  // to reliefs (KRA treats qualifying deductions similarly — approximation).
  estimateEmployee: (input) => {
    const gross = Math.max(0, input.grossAnnual);
    const nhif = Math.min(input.nhisContribution ?? gross * NHIF_RATE, NHIF_ANNUAL_CAP);
    const nssf = Math.min(input.pensionContribution ?? gross * NSSF_RATE, NSSF_ANNUAL_CAP);
    const nhf = Math.min(input.nhfContribution ?? 0, gross);
    const reliefs = PERSONAL_RELIEF_ANNUAL + nhif + nssf + nhf;
    const taxableIncome = Math.max(0, gross - reliefs);
    return toEstimate(gross, reliefs, taxableIncome);
  },

  // Monthly remittance (KRA PAYE is remitted monthly via iTax).
  // ASSUMPTION: due on the 9th of the month following the pay month
  // (PAYE statutory deadline is the 9th; iTax often shows ~9th/10th).
  remittanceSchedule: (annualTax, year) => {
    const y = year ?? new Date().getFullYear();
    const monthly = annualTax / 12;
    const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    const periods: RemittancePeriod[] = [];
    for (let m = 0; m < 12; m++) {
      const dueMonth = m === 11 ? 0 : m + 1; // December pay → due Jan 9 next year
      const dueYear = m === 11 ? y + 1 : y;
      periods.push({
        label: `Month ${m + 1}`,
        period: months[m],
        amount: monthly,
        dueDate: `${dueYear}-${String(dueMonth + 1).padStart(2, "0")}-09`,
      });
    }
    return periods;
  },

  // VAT: output 16% on income, input 16% on deductible expenses (recoverable
  // only if VAT-registered with KRA). Assumes all supplies standard-rated.
  estimateVat: (grossIncome, deductibleExpenses): VatEstimate => {
    const outputVat = Math.max(0, grossIncome) * KENYA_VAT_RATE;
    const inputVat = Math.max(0, deductibleExpenses) * KENYA_VAT_RATE;
    return { outputVat, inputVat, netVat: outputVat - inputVat };
  },

  disclaimer: () =>
    "This report is an estimate generated by TAXwise software and is not a tax return, assessment, or filing with the Kenya Revenue Authority (KRA). TAXwise is not a licensed tax practitioner, accountant, or tax consultancy, and nothing here constitutes tax, legal, or financial advice. Kenya tax rules are complex and fact-specific — have a qualified tax professional review your records before filing on iTax or making any payment.",
};
