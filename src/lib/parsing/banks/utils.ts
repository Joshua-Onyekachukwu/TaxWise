import { parsePdfTextWithDatePattern } from '../../server/pdf-parser';
import { NormalizedTransaction } from '../../csv-adapters/types';

/**
 * Shared plumbing for the bank-specific statement parsers.
 *
 * Each bank parser supplies a datePattern covering the date formats that
 * bank actually prints (see the comments in each parser). The heavy lifting
 * — amount/column disambiguation, Cr/Dr markers, two-line transactions and
 * non-transaction filtering — lives in the shared statement parser in
 * src/lib/server/pdf-parser.ts so behaviour stays consistent.
 */

// Footer markers that end the transaction listing on most Nigerian
// statements. Everything after the first match is page furniture / totals.
const FOOTER_RE =
  /(closing balance|closing avail|end of statement|statement ends|total\s+(debit|credit|transactions?|amount)|grand total|opening\s+balance\s+\d)/i;

export function extractStatementBody(text: string): string {
  const lines = text.split(/\r?\n|\f/);
  const out: string[] = [];
  let seenTransactionArea = false;

  for (const line of lines) {
    const trimmed = line.trim();
    // Stop at the first footer marker once we are clearly inside the
    // statement body (i.e. after a dated transaction or column header).
    if (seenTransactionArea && FOOTER_RE.test(trimmed)) break;
    if (/\d{1,4}[\/\-. ]\d{1,2}[\/\-. ]\d{2,4}|\d{1,2}\s+[A-Za-z]{3,9}/i.test(trimmed)) {
      seenTransactionArea = true;
    }
    out.push(line);
  }
  return out.join("\n");
}

export function parseBankStatement(
  text: string,
  datePattern: string
): NormalizedTransaction[] {
  const body = extractStatementBody(text);
  return parsePdfTextWithDatePattern(body, datePattern);
}
