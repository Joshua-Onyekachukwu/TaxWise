// Country-layer types. Every supported country implements TaxEngine so the
// rest of the app (reports, dashboard, shared reports) never branches on
// country code — it just asks the registry for the engine.

export interface TaxBand {
  min: number;
  max: number; // Infinity for top band
  rate: number;
}

export interface TaxEstimate {
  grossIncome: number;
  reliefs: number;
  taxableIncome: number;
  annualTax: number;
  monthlyTax: number;
  effectiveRate: number;
  marginalRate: number;
}

export interface RemittancePeriod {
  label: string;   // "Q1" / "Month 1"
  period: string;  // "Jan – Mar"
  amount: number;
  dueDate: string; // ISO date
}

export interface VatEstimate {
  outputVat: number;
  inputVat: number;
  netVat: number;
}

export interface CountryConfig {
  code: string;            // ISO-ish: "NG", "GH", "KE"
  name: string;            // "Nigeria"
  currency: string;        // "NGN"
  currencySymbol: string;  // display symbol for the currency
  taxAuthority: string;    // "FIRS" / "GRA" / "KRA"
  vatRate: number;         // 0.075 NG, 0.15 GH, 0.16 KE
  remittanceCadence: "quarterly" | "monthly";
  bands: TaxBand[];        // annual bands used by the estimator
}

export interface TaxEngine {
  config: CountryConfig;
  /** Self-employed/freelancer: business profits = receipts − deductible expenses. */
  estimateSelfEmployed(grossReceipts: number, deductibleExpenses: number): TaxEstimate;
  /** Employee/individual: gross − statutory reliefs, then banded tax. */
  estimateEmployee(input: {
    grossAnnual: number;
    pensionContribution?: number;
    nhfContribution?: number;
    nhisContribution?: number;
  }): TaxEstimate;
  /** Periodic remittance schedule for the estimated annual tax. */
  remittanceSchedule(annualTax: number, year?: number): RemittancePeriod[];
  /** Rough VAT position for VAT-registered businesses. */
  estimateVat(grossIncome: number, deductibleExpenses: number): VatEstimate;
  /** Jurisdiction-specific disclaimer shown on reports. */
  disclaimer(): string;
}
