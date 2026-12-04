import { NormalizedTransaction } from "./csv-types";

// Generic regex parser for bank-statement PDF text.
// Nigerian statements typically use DD/MM/YYYY or DD-MM-YYYY dates with
// debit/credit amounts or Cr/Dr markers.

const DATE_RE = /(\d{2}[\/\-]\d{2}[\/\-]\d{4}|\d{4}[\/\-]\d{2}[\/\-]\d{2}|\d{2}\s[A-Za-z]{3}\s\d{4}|\d{1,2}\s[A-Za-z]{3}\s\d{4})/;
const AMOUNT_RE = /[\d,]+\.\d{2}|[\d,]+/g;

function normalizeDate(dateStr: string): string | null {
  const m1 = dateStr.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
  if (m1) {
    const [, d, m, y] = m1;
    return `${y}-${m.padStart(2, "0")}-${d.padStart(2, "0")}`;
  }
  const m2 = dateStr.match(/^(\d{4})[\/\-](\d{2})[\/\-](\d{2})$/);
  if (m2) return dateStr.replace(/\//g, "-");
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return null;
  return d.toISOString().split("T")[0];
}

export function parsePdfText(text: string): NormalizedTransaction[] {
  const transactions: NormalizedTransaction[] = [];
  const lines = text.split("\n");

  for (const line of lines) {
    const dateMatch = line.match(DATE_RE);
    if (!dateMatch) continue;

    const date = normalizeDate(dateMatch[0]);
    if (!date) continue;

    const amounts = line.match(AMOUNT_RE);
    if (!amounts || amounts.length === 0) continue;

    const numericAmounts = amounts
      .map(a => parseFloat(a.replace(/,/g, "")))
      .filter(n => !isNaN(n) && n > 0);
    if (numericAmounts.length === 0) continue;

    let description = line.replace(dateMatch[0], "").trim();
    for (const amt of amounts) description = description.replace(amt, "");
    description = description.replace(/\b(Cr|Dr|cr|dr)\b/g, "").trim();
    description = description.replace(/[^\w\s\-\.]/g, " ").replace(/\s+/g, " ").trim();
    if (description.length < 3) continue;

    let amount = 0;
    let type: "income" | "expense" = "expense";

    const isCredit = /\b(cr|credit)\b/i.test(line);
    const isDebit = /\b(dr|debit)\b/i.test(line);

    if (numericAmounts.length >= 2) {
      // debit + credit + balance layout: first amount is the txn amount
      amount = numericAmounts[0];
      if (isCredit) type = "income";
      else if (isDebit) type = "expense";
      else {
        // Heuristic: if a later column is likely balance, use sign-free first amount
        type = isCredit ? "income" : "expense";
      }
    } else {
      amount = numericAmounts[0];
      if (isCredit) type = "income";
      else if (isDebit) type = "expense";
      else {
        // No marker: guess from context keywords in description
        type = /transfer|received|credit|payment from|refund/i.test(description) ? "income" : "expense";
      }
    }

    if (amount === 0 || isNaN(amount)) continue;

    transactions.push({
      date,
      description,
      amount,
      type,
      currency: "NGN",
      raw_row: line.trim(),
    });
  }

  return transactions;
}
