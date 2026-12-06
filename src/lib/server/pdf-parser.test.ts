import { parsePdfText, normalizeStatementDate } from "./pdf-parser";
import { bankParsers } from "../parsing/banks";

describe("normalizeStatementDate", () => {
  it("handles numeric formats", () => {
    expect(normalizeStatementDate("15/01/2026")).toBe("2026-01-15");
    expect(normalizeStatementDate("15-01-2026")).toBe("2026-01-15");
    expect(normalizeStatementDate("15.01.2026")).toBe("2026-01-15");
    expect(normalizeStatementDate("2026-01-15")).toBe("2026-01-15");
    expect(normalizeStatementDate("15/01/26")).toBe("2026-01-15");
  });

  it("handles alpha formats", () => {
    expect(normalizeStatementDate("15 Jan 2026")).toBe("2026-01-15");
    expect(normalizeStatementDate("15-Jan-2024")).toBe("2024-01-15");
    expect(normalizeStatementDate("15 January, 2026")).toBe("2026-01-15");
    expect(normalizeStatementDate("Jan 15, 2026")).toBe("2026-01-15");
    expect(normalizeStatementDate("January 15 2026")).toBe("2026-01-15");
  });

  it("rejects non-dates", () => {
    expect(normalizeStatementDate("3 TRANSFER 2026")).toBeNull();
    expect(normalizeStatementDate("hello")).toBeNull();
    expect(normalizeStatementDate("32/13/2026")).toBeNull();
  });
});

const GTBANK_TEXT = `
Guaranty Trust Bank
Account Statement
Statement Period: 01/01/2026 to 31/01/2026
Account Number: 0123456789

Date        Narration                          Debit       Credit      Balance
Opening Balance                                              45,000.00
15-Jan-2026  TRANSFER FROM ABC LTD                   0.00      10,000.00    55,000.00
16-Jan-2026  POS PURCHASE SHOPRITE IKEJA        1,500.00        0.00    53,500.00
17-Jan-2026  UBA TRANSFER OUT                  20,000.00        0.00    33,500.00
18-Jan-2026  SALARY CREDIT                          0.00   150,000.00   183,500.00
Closing Balance                                                                  183,500.00
Total Debit: 21,500.00   Total Credit: 160,000.00
`;

const ACCESS_TEXT = `
Access Bank
E-Statement
Date        Description                    Debit      Credit     Balance
05/01/2026  CASH DEPOSIT                 0.00      25,000.00   70,000.00
07/01/2026  ELECTRICITY BILL PAYMENT  8,500.00        0.00    61,500.00
09/01/2026  TRANSFER FROM CHINEDU    0.00       5,000.00    66,500.00
Closing Balance                                                    66,500.00
`;

const TWO_LINE_TEXT = `
Zenith Bank
Statement
Date          Description
15 Jan 2026   TRANSFER TO
                         12,000.00      38,000.00
17 Jan 2026   POS PURCHASE
                         3,400.00      34,600.00
`;

const MIXED_DATES_TEXT = `
First Bank
Date          Description                    Amount      Balance
10.01.2026    POS PURCHASE STORE A          2,500.00    47,500.00
Jan 12, 2026  TRANSFER FROM CLIENT          0.00       10,000.00    57,500.00
14/01/2026    ATM WITHDRAWAL                   20,000.00        0.00    37,500.00
`;

describe("parsePdfText", () => {
  it("parses GTBank-style debit/credit/balance columns", () => {
    const txs = parsePdfText(GTBANK_TEXT);
    // opening/closing balance, totals, period header must be excluded
    expect(txs).toHaveLength(4);
    const credit = txs.find((t) => t.amount === 10000);
    const debit = txs.find((t) => t.amount === 1500);
    const salary = txs.find((t) => t.amount === 150000);
    expect(credit?.type).toBe("income");
    expect(debit?.type).toBe("expense");
    expect(salary?.type).toBe("income");
    expect(txs.every((t) => t.currency === "NGN")).toBe(true);
  });

  it("parses Access-style dd/mm/yyyy statements", () => {
    const txs = parsePdfText(ACCESS_TEXT);
    expect(txs).toHaveLength(3);
    expect(txs[0].type).toBe("income");
    expect(txs[0].amount).toBe(25000);
    expect(txs[1].type).toBe("expense");
    expect(txs[1].amount).toBe(8500);
  });

  it("merges two-line transactions", () => {
    const txs = parsePdfText(TWO_LINE_TEXT);
    expect(txs).toHaveLength(2);
    expect(txs[0].date).toBe("2026-01-15");
    expect(txs[0].amount).toBe(12000);
    expect(txs[0].type).toBe("expense"); // "TRANSFER TO"
    expect(txs[0].description).toContain("TRANSFER TO");
    expect(txs[1].amount).toBe(3400);
  });

  it("handles mixed date formats", () => {
    const txs = parsePdfText(MIXED_DATES_TEXT);
    expect(txs).toHaveLength(3);
    expect(txs.map((t) => t.date)).toEqual([
      "2026-01-10",
      "2026-01-12",
      "2026-01-14",
    ]);
  });

  it("returns empty for scanned/image-only PDFs", () => {
    expect(parsePdfText("")).toEqual([]);
    expect(parsePdfText("   \n  \n")).toEqual([]);
    expect(parsePdfText("This PDF contains only scanned images.")).toEqual([]);
  });

  it("filters totals, balances and account-number lines", () => {
    const txs = parsePdfText(GTBANK_TEXT);
    expect(txs.some((t) => /balance|total/i.test(t.description))).toBe(false);
    expect(txs.some((t) => t.amount === 183500)).toBe(false);
    expect(txs.some((t) => t.amount === 45000)).toBe(false);
  });
});

describe("bank parsers", () => {
  it("gtbank parser is selected for GTBank text and parses", () => {
    const parser = bankParsers.find((p) => p.bankIdentifier === "gtbank")!;
    expect(parser.compatibilityTest.test(GTBANK_TEXT)).toBe(true);
    const txs = parser.parse(GTBANK_TEXT);
    expect(txs.length).toBeGreaterThanOrEqual(4);
    expect(txs.find((t) => t.amount === 10000)?.type).toBe("income");
  });

  it("accessbank parser detects Access statements", () => {
    const parser = bankParsers.find((p) => p.bankIdentifier === "accessbank")!;
    expect(parser.compatibilityTest.test(ACCESS_TEXT)).toBe(true);
    const txs = parser.parse(ACCESS_TEXT);
    expect(txs.length).toBeGreaterThanOrEqual(3);
  });

  it("zenithbank parser detects Zenith statements", () => {
    const parser = bankParsers.find((p) => p.bankIdentifier === "zenithbank")!;
    expect(parser.compatibilityTest.test(TWO_LINE_TEXT)).toBe(true);
    const txs = parser.parse(TWO_LINE_TEXT);
    expect(txs.length).toBeGreaterThanOrEqual(2);
  });
});
