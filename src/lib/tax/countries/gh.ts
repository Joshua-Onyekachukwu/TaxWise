// Ghana income tax estimation — Income Tax Act, 2015 (Act 896) as amended.
// MVP estimator: annual progressive bands applied to taxable income, with
// PAYE-style reliefs for employees and deductible-expense treatment for
// self-employed. These are APPROXIMATIONS for estimation only — NOT tax advice.

import type { TaxBand, TaxEngine, TaxEstimate, VatEstimate, RemittancePeriod } from "../types";

// ---------------------------------------------------------------------------
// Bands (annual, GHS, applied to TAXABLE income after reliefs)
// ---------------------------------------------------------------------------
// Ghana PAYE resident individual annual brackets are commonly published as
// monthly bands; the figures below are the annual equivalents of the widely
// cited resident brackets (GH₵510–690 @5%, etc.) consolidated into annual
// taxable thresholds. The bottom band starts at GH₵0 rather than a nil band
// because the first ~GH₵360/year is relieved via personal reliefs — see
// estimateEmployee() below. Documented approximation.
export const GHANA_ANNUAL_BANDS: TaxBand[] = [
  { min: 0,      max: 6_120,   rate: 0.05  }, // GH₵510/month equivalent
  { min: 6_120,  max: 14_160,  rate: 0.10  }, // GH₵1,180/month
  { min: 14_160, max: 25_560,  rate: 0.175 }, // GH₵2,130/month
  { min: 25_560, max: 38_340,  rate: 0.25  }, // GH₵3,195/month
  { min: 38_340, max: Infinity, rate: 0.30 }, // top band
];

export const GHANA_VAT_RATE = 0.15; // standard rate (COVID-era reduced 12.5% expired; back to 15%)

// Personal relief: GH₵2,484 per year (GH₵207/month), claimable by resident individuals.
const PERSONAL_RELIEF_ANNUAL = 2_484;

// Statutory levies approximated as a % of gross emoluments:
//   NHIL (National Health Insurance Levy) 2.5%
//   GETFund levy 2.5%
//   COVID-19 Health Recovery Levy 2.5% (made permanent; treated here as a levy)
// Total ≈ 7.5% of gross. In practice these are employer-remitted on total
// emoluments (some capped); we apply them flat — documented approximation.
const LEVY_RATE = 0.025 * 3; // 7.5%

/** Tax due on a given taxable amount within a band set. */
export function ghanaTaxOnAmount(taxable: number, bands: TaxBand[] = GHANA_ANNUAL_BANDS): number {
  if (taxable <= 0) return 0;
  let tax = 0;
  for (const band of bands) {
    if (taxable <= band.min) break;
    const slice = Math.min(taxable, band.max) - band.min;
    if (slice > 0) tax += slice * band.rate;
  }
  return tax;
}

export function ghanaMarginalRateFor(taxable: number): number {
  for (const band of GHANA_ANNUAL_BANDS) {
    if (taxable <= band.max) return band.rate;
  }
  return GHANA_ANNUAL_BANDS[GHANA_ANNUAL_BANDS.length - 1].rate;
}

function toEstimate(grossIncome: number, reliefs: number, taxableIncome: number): TaxEstimate {
  const annualTax = ghanaTaxOnAmount(taxableIncome);
  return {
    grossIncome,
    reliefs,
    taxableIncome,
    annualTax,
    monthlyTax: annualTax / 12,
    effectiveRate: grossIncome > 0 ? annualTax / grossIncome : 0,
    marginalRate: ghanaMarginalRateFor(taxableIncome),
  };
}

export const ghanaEngine: TaxEngine = {
  config: {
    code: "GH",
    name: "Ghana",
    currency: "GHS",
    currencySymbol: "₵",
    taxAuthority: "GRA",
    vatRate: GHANA_VAT_RATE,
    remittanceCadence: "quarterly",
    bands: GHANA_ANNUAL_BANDS,
  },

  // Self-employed: business profits = receipts − deductible expenses, then
  // personal relief. GRA expects self-employed individuals to keep proper
  // records and file quarterly provisional returns.
  estimateSelfEmployed: (grossReceipts, deductibleExpenses) => {
    const profits = Math.max(0, grossReceipts - deductibleExpenses);
    const taxableIncome = Math.max(0, profits - PERSONAL_RELIEF_ANNUAL);
    return toEstimate(grossReceipts, deductibleExpenses + PERSONAL_RELIEF_ANNUAL, taxableIncome);
  },

  // Employee: gross − (personal relief + NHIL/GETFund/COVID levies + any
  // voluntary SSNIT/NHIS-type contributions supplied by the caller).
  estimateEmployee: (input) => {
    const gross = Math.max(0, input.grossAnnual);
    const levies = gross * LEVY_RATE;
    // nhisContribution is treated as an additional voluntary/social-security
    // relief; pensionContribution likewise. Capped at gross to be safe.
    const extraReliefs = Math.min(
      (input.pensionContribution ?? 0) + (input.nhisContribution ?? 0) + (input.nhfContribution ?? 0),
      gross
    );
    const reliefs = PERSONAL_RELIEF_ANNUAL + levies + extraReliefs;
    const taxableIncome = Math.max(0, gross - reliefs);
    return toEstimate(gross, reliefs, taxableIncome);
  },

  // Quarterly remittance (GRA provisional/self-employed cadence).
  // ASSUMPTION: returns due by the end of the month following each quarter
  // end (Apr 30, Jul 31, Oct 31, Jan 31). Actual GRA deadlines vary; verify.
  remittanceSchedule: (annualTax, year) => {
    const y = year ?? new Date().getFullYear();
    const q = annualTax / 4;
    const periods: { label: string; period: string; dueDate: string }[] = [
      { label: "Q1", period: "Jan – Mar", dueDate: `${y}-04-30` },
      { label: "Q2", period: "Apr – Jun", dueDate: `${y}-07-31` },
      { label: "Q3", period: "Jul – Sep", dueDate: `${y}-10-31` },
      { label: "Q4", period: "Oct – Dec", dueDate: `${y + 1}-01-31` },
    ];
    return periods.map<RemittancePeriod>(p => ({ ...p, amount: q }));
  },

  // VAT: output 15% on income, input 15% on deductible expenses (recoverable
  // only if VAT-registered with GRA). Assumes all supplies standard-rated.
  estimateVat: (grossIncome, deductibleExpenses): VatEstimate => {
    const outputVat = Math.max(0, grossIncome) * GHANA_VAT_RATE;
    const inputVat = Math.max(0, deductibleExpenses) * GHANA_VAT_RATE;
    return { outputVat, inputVat, netVat: outputVat - inputVat };
  },

  disclaimer: () =>
    "This report is an estimate generated by TAXwise software and is not a tax return, assessment, or filing with the Ghana Revenue Authority (GRA). TAXwise is not a licensed tax practitioner, accountant, or tax consultancy, and nothing here constitutes tax, legal, or financial advice. Ghana tax rules are complex and fact-specific — have a qualified tax professional review your records before filing or making any payment.",
};
