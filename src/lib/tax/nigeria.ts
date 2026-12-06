// Nigerian Personal Income Tax estimation — Finance Act 2023 / PITA (as amended).
// MVP estimator: monthly PAYE bands applied to annualized income, with
// consolidated relief for employed individuals and deductible-expense
// treatment for freelancers/self-employed. NOT tax advice.

export interface TaxBand {
  min: number;
  max: number; // Infinity for top band
  rate: number;
}

// Monthly tax bands (₦). Same thresholds are used for annual consolidated computation
// when income is annualized — this is the standard simplification for estimation.
export const MONTHLY_BANDS: TaxBand[] = [
  { min: 0, max: 300_000, rate: 0.07 },
  { min: 300_000, max: 600_000, rate: 0.11 },
  { min: 600_000, max: 1_100_000, rate: 0.15 },
  { min: 1_100_000, max: 1_600_000, rate: 0.21 },
  { min: 1_600_000, max: Infinity, rate: 0.24 },
];

export const ANNUAL_BANDS: TaxBand[] = MONTHLY_BANDS.map(b => ({
  min: b.min * 12,
  max: b.max === Infinity ? Infinity : b.max * 12,
  rate: b.rate,
}));

/** Tax due on a given taxable amount within a band set. */
export function taxOnAmount(taxable: number, bands: TaxBand[] = ANNUAL_BANDS): number {
  if (taxable <= 0) return 0;
  let tax = 0;
  for (const band of bands) {
    if (taxable <= band.min) break;
    const slice = Math.min(taxable, band.max) - band.min;
    if (slice > 0) tax += slice * band.rate;
  }
  return tax;
}

/** Consolidated Relief Allowance: higher of ₦200,000 or 1% of gross, plus 20% of gross. */
export function consolidatedRelief(grossAnnual: number): number {
  return Math.max(200_000, grossAnnual * 0.01) + grossAnnual * 0.20;
}

export interface EmployeeInputs {
  grossAnnual: number;
  pensionContribution?: number; // annual, capped at 8% of gross (employee + employer combined cap)
  nhfContribution?: number;     // annual, 2.5% of monthly emoluments
  nhisContribution?: number;    // annual, 5% capped at ₦18,000/month
}

export interface TaxEstimate {
  grossIncome: number;
  reliefs: number;
  taxableIncome: number;
  annualTax: number;
  monthlyTax: number;
  effectiveRate: number;  // tax / gross
  marginalRate: number;   // rate of the top bracket reached
}

/** Estimate annual PIT for an employee (PAYE-style consolidated computation). */
export function estimateEmployeeTax(input: EmployeeInputs): TaxEstimate {
  const { grossAnnual } = input;
  const pension = Math.min(input.pensionContribution ?? 0, grossAnnual * 0.08);
  const nhf = Math.min(input.nhfContribution ?? 0, grossAnnual * 0.025);
  const nhis = Math.min(input.nhisContribution ?? 0, 18_000 * 12);
  const cra = consolidatedRelief(grossAnnual);

  const reliefs = pension + nhf + nhis + cra;
  const taxableIncome = Math.max(0, grossAnnual - reliefs);
  const annualTax = taxOnAmount(taxableIncome);

  return {
    grossIncome: grossAnnual,
    reliefs,
    taxableIncome,
    annualTax,
    monthlyTax: annualTax / 12,
    effectiveRate: grossAnnual > 0 ? annualTax / grossAnnual : 0,
    marginalRate: marginalRateFor(taxableIncome),
  };
}

// VAT — Finance Act 2019/2020 set the standard rate at 7.5% (effective Feb 2020).
export const VAT_RATE = 0.075;

export interface VatEstimate {
  outputVat: number;  // VAT charged on income/supplies
  inputVat: number;   // VAT borne on deductible expenses (recoverable if registered)
  netVat: number;     // output − input (amount likely payable to FIRS)
}

/**
 * Rough VAT position for a business: output VAT on gross income at 7.5%,
 * input VAT on deductible expenses at 7.5%. Assumes all supplies are
 * standard-rated and expenses bear VAT — an estimate only.
 */
export function estimateVat(grossIncome: number, deductibleExpenses: number): VatEstimate {
  const outputVat = Math.max(0, grossIncome) * VAT_RATE;
  const inputVat = Math.max(0, deductibleExpenses) * VAT_RATE;
  return {
    outputVat,
    inputVat,
    netVat: outputVat - inputVat,
  };
}

/**
 * Estimate annual PIT for a freelancer/self-employed person:
 * business profits = gross receipts − allowable deductible expenses.
 */
export function estimateSelfEmployedTax(
  grossReceipts: number,
  deductibleExpenses: number
): TaxEstimate {
  const taxableIncome = Math.max(0, grossReceipts - deductibleExpenses);
  const annualTax = taxOnAmount(taxableIncome);
  return {
    grossIncome: grossReceipts,
    reliefs: deductibleExpenses,
    taxableIncome,
    annualTax,
    monthlyTax: annualTax / 12,
    effectiveRate: grossReceipts > 0 ? annualTax / grossReceipts : 0,
    marginalRate: marginalRateFor(taxableIncome),
  };
}

export function marginalRateFor(taxable: number): number {
  for (const band of ANNUAL_BANDS) {
    if (taxable <= band.max) return band.rate;
  }
  return ANNUAL_BANDS[ANNUAL_BANDS.length - 1].rate;
}

export interface QuarterlyPayment {
  quarter: string;
  period: string;
  amount: number;
  dueDate: string; // ISO date — 21st of month following quarter end
}

/**
 * Self-employed persons in Nigeria remit PIT quarterly.
 * Quarters: Q1 Jan–Mar, Q2 Apr–Jun, Q3 Jul–Sep, Q4 Oct–Dec.
 * Return due ~21st of the month after each quarter ends.
 */
export function quarterlyPayments(annualTax: number, year?: number): QuarterlyPayment[] {
  const y = year ?? new Date().getFullYear();
  const q = annualTax / 4;
  return [
    { quarter: "Q1", period: "Jan – Mar", amount: q, dueDate: `${y}-04-21` },
    { quarter: "Q2", period: "Apr – Jun", amount: q, dueDate: `${y}-07-21` },
    { quarter: "Q3", period: "Jul – Sep", amount: q, dueDate: `${y}-10-21` },
    { quarter: "Q4", period: "Oct – Dec", amount: q, dueDate: `${y + 1}-01-21` },
  ];
}

/** Nigerian expense categories that are generally tax-deductible for business. */
export const DEDUCTIBLE_CATEGORY_KEYWORDS = [
  'internet', 'utilities', 'software', 'subscription', 'office', 'rent (office)',
  'professional', 'transport (business)', 'education', 'training', 'equipment',
];

export interface TaxOpportunity {
  title: string;
  detail: string;
  potentialSaving: number;
}

/**
 * Surface practical, law-aware suggestions based on the user's transaction data.
 * potentialSaving is a rough estimate at the user's marginal rate.
 */
export function taxOpportunities(input: {
  taxableIncome: number;
  uncategorizedExpenseCount: number;
  deductibleMarked: number;
  topUncategorizedMerchants: { name: string; amount: number }[];
}): TaxOpportunity[] {
  const rate = marginalRateFor(input.taxableIncome);
  const opps: TaxOpportunity[] = [];

  if (input.uncategorizedExpenseCount > 0) {
    opps.push({
      title: 'Review uncategorized expenses',
      detail: `${input.uncategorizedExpenseCount} expense(s) have no category. Business-related costs may be deductible under PITA.`,
      potentialSaving: 0,
    });
  }

  for (const m of input.topUncategorizedMerchants.slice(0, 3)) {
    opps.push({
      title: `Check if "${m.name}" is deductible`,
      detail: `₦${m.amount.toLocaleString()} in uncategorized spend at this merchant. If business-related, it may reduce taxable income.`,
      potentialSaving: m.amount * rate,
    });
  }

  opps.push({
    title: 'Keep receipts for deductible claims',
    detail: 'FIRS may request evidence for large deductions. Retain invoices/receipts for at least 6 years.',
    potentialSaving: 0,
  });

  opps.push({
    title: 'Consider pension contributions',
    detail: 'Voluntary pension contributions (up to 8% of income) are deductible and reduce taxable income.',
    potentialSaving: Math.min(input.taxableIncome * 0.08, input.taxableIncome) * rate,
  });

  opps.push({
    title: 'Check input VAT recovery',
    detail: 'If you are VAT-registered, input VAT on business purchases (software, equipment, professional fees) may be recoverable — separate from PIT deductions.',
    potentialSaving: 0,
  });

  return opps;
}
