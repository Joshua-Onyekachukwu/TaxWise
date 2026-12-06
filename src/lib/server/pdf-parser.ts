import { NormalizedTransaction } from "./csv-types";

// ---------------------------------------------------------------------------
// Generic regex parser for bank-statement PDF text (Nigerian banks).
//
// Handles the messiness of real pdf-parse output:
//  - Many date formats: DD/MM/YYYY, DD-MM-YY, DD.MM.YYYY, YYYY-MM-DD,
//    "15 Jan 2026", "15-Jan-2024", "Jan 15, 2026".
//  - Debit/Credit/Balance column layouts, Cr/Dr suffixes, Withdrawal/Deposit
//    column headers, and running-balance third numbers.
//  - Two-line transactions (date+description on one line, amounts on the next,
//    or a description line preceding the dated line).
//  - Filters headers, totals, balances, account numbers and page furniture.
// ---------------------------------------------------------------------------

// ---------------------------------------------------------------------------
// Dates
// ---------------------------------------------------------------------------

const MONTH_LOOKUP: Record<string, string> = {
  jan: "01", feb: "02", mar: "03", apr: "04", may: "05", jun: "06",
  jul: "07", aug: "08", sep: "09", oct: "10", nov: "11", dec: "12",
};

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

function normYear(y: string): number | null {
  let year = parseInt(y, 10);
  if (y.length === 2) year += 2000;
  if (isNaN(year) || year < 1990 || year > 2100) return null;
  return year;
}

/**
 * Normalize the date formats found on Nigerian bank statements to ISO
 * YYYY-MM-DD. Returns null when the text is not a usable date (e.g. an
 * alphabetic token that merely looks like a month-name date).
 */
export function normalizeStatementDate(raw: string): string | null {
  const s = raw.trim();
  if (!s) return null;

  if (/[A-Za-z]/.test(s)) {
    // "15 Jan 2026" / "15-Jan-2024" / "15 January, 2026"
    let m = s.match(/^(\d{1,2})\s*[-]?\s*([A-Za-z]{3,9})\.?,?\s*[-]?\s*(\d{2,4})$/);
    if (m) {
      const month = MONTH_LOOKUP[m[2].slice(0, 3).toLowerCase()];
      const year = normYear(m[3]);
      const day = parseInt(m[1], 10);
      if (!month || year === null || day < 1 || day > 31) return null;
      return `${year}-${month}-${pad2(day)}`;
    }
    // "Jan 15, 2026" / "January 15 2026"
    m = s.match(/^([A-Za-z]{3,9})\.?\s+(\d{1,2}),?\s*(\d{2,4})$/);
    if (m) {
      const month = MONTH_LOOKUP[m[1].slice(0, 3).toLowerCase()];
      const year = normYear(m[3]);
      const day = parseInt(m[2], 10);
      if (!month || year === null || day < 1 || day > 31) return null;
      return `${year}-${month}-${pad2(day)}`;
    }
    return null;
  }

  const parts = s.split(/[\/\-.]/);
  if (parts.length !== 3) return null;
  const [a, b, c] = parts;
  let year: number, month: number, day: number;
  if (a.length === 4) {
    // YYYY-MM-DD / YYYY/MM/DD
    year = parseInt(a, 10); month = parseInt(b, 10); day = parseInt(c, 10);
  } else {
    // DD/MM/YYYY, DD-MM-YY, DD.MM.YYYY (Nigerian order: day first)
    day = parseInt(a, 10); month = parseInt(b, 10);
    year = c.length === 2 ? 2000 + parseInt(c, 10) : parseInt(c, 10);
  }
  if (isNaN(year) || isNaN(month) || isNaN(day)) return null;
  if (month < 1 || month > 12 || day < 1 || day > 31 || year < 1990 || year > 2100) {
    return null;
  }
  return `${year}-${pad2(month)}-${pad2(day)}`;
}

// Broad date pattern. Every candidate is validated through
// normalizeStatementDate(), so false positives (e.g. "3 TRANSFER 2026")
// are simply ignored rather than corrupting the parse.
const DATE_SOURCE =
  "\\d{4}[\\/\\-.]\\d{1,2}[\\/\\-.]\\d{1,2}" +                 // YYYY-MM-DD
  "|\\d{1,2}[\\/\\-.]\\d{1,2}[\\/\\-.]\\d{2,4}" +               // DD/MM/YYYY, DD-MM-YY, DD.MM.YYYY
  "|\\d{1,2}[-\\s]+[A-Za-z]{3,9}\\.?,?\\s*[-\\s]*\\d{2,4}" +    // 15 Jan 2026, 15-Jan-2024
  "|[A-Za-z]{3,9}\\.?\\s+\\d{1,2},?\\s*\\d{2,4}";               // Jan 15, 2026

const DEFAULT_DATE_RE = new RegExp(`(?:${DATE_SOURCE})`, "gi");

// ---------------------------------------------------------------------------
// Line filtering
// ---------------------------------------------------------------------------

// Lines that can never be transactions: headers, totals, balances, account
// numbers, page furniture.
const SKIP_LINE_RE =
  /(opening balance|closing balance|balance\s*b\/?f\b|brought forward|carried forward|balance carried forward|ledger balance|available balance|total\s+(debit|credit|withdrawal|deposit|amount|transactions?|value)|grand total|statement\s+(period|date|of account)|account\s*(number|no\.?|#|:)|a\/c\s*(number|no\.?|#|:)|acct\.?\s*(no\.?|number|#|:)|interest rate|overdraft|page\s+\d|\bpage\b.*\bof\b|swift|sort code|tax\s*id|\btin\b|period\s*[:\-]|www\.|https?:|@)/i;

// Text that should never seed an "orphan" description (bank names, headers).
const DESC_BLOCK_RE =
  /bank|statement|account|ltd\.?|plc\.?|customer|address|telephone|e-?mail|www\.|http|page|branch|period|currency|naira|ngn\b|swift|sort code|\btin\b|tax\b|invoice\s*(no|number)?\s*:|receipt\s*(no|number)?\s*:/i;

// ---------------------------------------------------------------------------
// Amount extraction
// ---------------------------------------------------------------------------

interface AmountToken {
  raw: string;
  value: number;
  start: number; // index within the (date-blanked) line
  end: number;
  marker?: "cr" | "dr"; // trailing Cr/Dr suffix on the amount itself
  negative: boolean;    // amount wrapped in parentheses, e.g. (1,234.00)
}

// Matches money tokens: 1,234.56 / 1234.56 / 1,234 / 1234, with an optional
// trailing Cr/Dr marker. Lookarounds prevent matching inside words, dates,
// account numbers or version strings.
const AMOUNT_SOURCE =
  "(?<![\\w.,])(\\d{1,3}(?:,\\d{3})+(?:\\.\\d{1,2})?|\\d+(?:\\.\\d{1,2})?)(?:\\s*(cr|dr))?(?![\\w.,])";

function extractAmounts(line: string): AmountToken[] {
  const re = new RegExp(AMOUNT_SOURCE, "gi");
  const tokens: AmountToken[] = [];
  let m: RegExpExecArray | null;
  while ((m = re.exec(line)) !== null) {
    const start = m.index;
    const amountLen = m[1].length;
    const end = start + amountLen;
    const before = line.slice(0, start);
    const after = line.slice(end);
    tokens.push({
      raw: m[1],
      value: parseFloat(m[1].replace(/,/g, "")),
      start,
      end,
      marker: m[2] ? (m[2].toLowerCase() as "cr" | "dr") : undefined,
      negative: /\(\s*$/.test(before) && /^\s*\)/.test(after),
    });
  }
  return tokens;
}

// ---------------------------------------------------------------------------
// Column detection (Debit / Credit / Balance headers)
// ---------------------------------------------------------------------------

interface AmountColumns {
  debitX: number;   // char index (center) of the debit/withdrawal header
  creditX: number;  // char index (center) of the credit/deposit header
  balanceX: number; // -1 when no balance column was found
}

function indexOfAnyCI(haystack: string, needles: string[]): { idx: number; len: number } | null {
  const lower = haystack.toLowerCase();
  let best: { idx: number; len: number } | null = null;
  for (const n of needles) {
    const i = lower.indexOf(n);
    if (i >= 0 && (!best || i < best.idx)) best = { idx: i, len: n.length };
  }
  return best;
}

function detectAmountColumns(lines: string[]): AmountColumns | null {
  // Look at the first page-ish of the document for a header row that names
  // both sides of the ledger plus optionally a balance column.
  for (let i = 0; i < Math.min(lines.length, 80); i++) {
    const line = lines[i];
    if (!line || line.length > 300) continue;
    const lower = line.toLowerCase();
    const hasDebitWord = /\b(debit|withdrawal)\b/.test(lower);
    const hasCreditWord = /\b(credit|deposit)\b/.test(lower);
    if (!hasDebitWord || !hasCreditWord) continue;
    // Guard against transaction lines that merely mention debit/credit:
    // a real column header also names the row dimension or balance.
    if (!/\b(date|narration|description|particulars|transaction|value|balance|withdrawal|deposit|dr|cr)\b/.test(lower)) {
      continue;
    }
    const d = indexOfAnyCI(line, ["debit", "withdrawal"]);
    const c = indexOfAnyCI(line, ["credit", "deposit"]);
    const b = indexOfAnyCI(line, ["balance", "bal"]);
    if (!d || !c) continue;
    if (Math.abs(c.idx - d.idx) < 6) continue; // same word region, not columns
    return {
      debitX: d.idx + Math.floor(d.len / 2),
      creditX: c.idx + Math.floor(c.len / 2),
      balanceX: b ? b.idx + Math.floor(b.len / 2) : -1,
    };
  }
  return null;
}

type ColumnKind = "debit" | "credit" | "balance" | null;

function nearestColumn(token: AmountToken, cols: AmountColumns): ColumnKind {
  const center = (token.start + token.end) / 2;
  const candidates: { kind: ColumnKind; x: number }[] = [
    { kind: "debit", x: cols.debitX },
    { kind: "credit", x: cols.creditX },
  ];
  if (cols.balanceX >= 0) candidates.push({ kind: "balance", x: cols.balanceX });

  let best: ColumnKind = null;
  let bestDist = Infinity;
  for (const c of candidates) {
    // Numeric columns are usually right-aligned: compare token edges too.
    const dist = Math.min(
      Math.abs(token.start - c.x),
      Math.abs(token.end - c.x),
      Math.abs(center - c.x)
    );
    if (dist < bestDist) {
      bestDist = dist;
      best = c.kind;
    }
  }
  // Beyond this the extraction almost certainly lost the column layout.
  return bestDist <= 45 ? best : null;
}

// ---------------------------------------------------------------------------
// Classification
// ---------------------------------------------------------------------------

// Weighted keyword scoring. Strong phrases dominate; weak markers only
// break ties. Anything unresolved defaults to "expense" (safe for tax
// deduction analysis — better to under-claim than invent income).
const INCOME_STRONG_RE =
  /\b(received|refund|salary|wages|stipend|remuneration|proceeds|reversal|inward|deposit|dividend|interest|transfer\s+from|payment\s+from|funds?\s+(?:transferred|received|credited)|paid\s+into|collection|credit\s+advice|loan\s+disbursement|salary\s+credit)\b/gi;
const EXPENSE_STRONG_RE =
  /\b(transfer\s+to|withdrawal|purchase|pos\b|atm\b|debit\s+card|charge[ds]?\b|fees?\b|subscription|airtime|bought|levy|penalty|rent|repayment|emi\b|service\s+charge|stamp\s+duty|vat\b|tax\s+payment|school\s+fees?)\b/gi;
const INCOME_WEAK_RE = /\b(credit|inflow|income|cr)\b/gi;
const EXPENSE_WEAK_RE = /\b(debit|outflow|payment|paid|withdraw|dr)\b/gi;

function countMatches(re: RegExp, text: string): number {
  re.lastIndex = 0;
  const matches = text.match(re);
  return matches ? matches.length : 0;
}

function cleanDescription(rest: string, tokens: AmountToken[]): string {
  // Blank out every amount span, then strip Cr/Dr markers, punctuation and
  // any leftover bare numbers (reference/account fragments).
  const chars = rest.split("");
  for (const t of tokens) {
    for (let i = t.start; i < t.end; i++) chars[i] = " ";
  }
  let s = chars.join("");
  s = s.replace(/\b(?:cr|dr)\b/gi, " ");
  s = s.replace(/[^\w\s\-.,]/g, " ");
  s = s.replace(/\b\d[\d.,]*\b/g, " "); // leftover numbers: refs, account bits
  s = s.replace(/\s+/g, " ").trim();
  return s;
}

interface Classified {
  amount: number;
  type: "income" | "expense";
}

function classify(
  rest: string,
  tokens: AmountToken[],
  columns: AmountColumns | null,
  extraText = ""
): Classified | null {
  const nonzero = tokens.filter((t) => t.value > 0 && !isNaN(t.value));
  if (nonzero.length === 0) return null;

  // 1) Explicit Cr/Dr markers attached to an amount, or parenthesised
  //    (negative) amounts — the strongest signal available.
  const marked = tokens.filter((t) => t.marker || t.negative);
  const markedNonZero = marked.filter((t) => t.value > 0);
  if (markedNonZero.length > 0) {
    const pick = markedNonZero[0];
    if (pick.negative) return { amount: pick.value, type: "expense" };
    if (pick.marker) {
      return { amount: pick.value, type: pick.marker === "cr" ? "income" : "expense" };
    }
  }

  // 2) Column positions from a detected Debit/Credit(/Balance) header.
  if (columns) {
    const mapped = nonzero
      .map((t) => ({ t, col: nearestColumn(t, columns) }))
      .filter((x): x is { t: AmountToken; col: "debit" | "credit" } =>
        x.col === "debit" || x.col === "credit"
      );
    if (mapped.length > 0) {
      // First mapped token in line order wins; in a debit/credit/balance
      // layout only one side is ever populated.
      const pick = mapped[0];
      return { amount: pick.t.value, type: pick.col === "credit" ? "income" : "expense" };
    }
  }

  // 3) Positional convention when no headers/markers exist:
  //    - 2+ numbers with a leading 0.00 -> the populated side of a
  //      debit/credit pair (no balance column printed).
  //    - 3+ numbers -> [debit, credit, balance]: whichever of the first two
  //      is non-zero is the transaction amount and its side gives the type.
  if (tokens.length >= 3) {
    const [first, second] = tokens;
    if (first.value > 0 && second.value === 0) {
      return { amount: first.value, type: "expense" };
    }
    if (first.value === 0 && second.value > 0) {
      return { amount: second.value, type: "income" };
    }
    // Both populated or both zero: fall through to keyword scoring with the
    // first number treated as the transaction amount.
  } else if (tokens.length === 2) {
    const [first, second] = tokens;
    if (first.value === 0 && second.value > 0) {
      return { amount: second.value, type: "income" };
    }
    if (first.value > 0 && second.value === 0) {
      return { amount: first.value, type: "expense" };
    }
  }

  // 4) Line-level Cr/Dr words plus description keywords.
  const lineCr = /\bcr\b/i.test(rest);
  const lineDr = /\bdr\b/i.test(rest);
  const desc = cleanDescription(rest, tokens);
  // extraText carries the description half of a two-line transaction so its
  // keywords still influence income/expense classification.
  const keywordText = extraText ? `${desc} ${extraText}` : desc;

  let income = countMatches(INCOME_STRONG_RE, keywordText) * 3 +
    countMatches(INCOME_WEAK_RE, keywordText) + (lineCr ? 3 : 0);
  let expense = countMatches(EXPENSE_STRONG_RE, keywordText) * 3 +
    countMatches(EXPENSE_WEAK_RE, keywordText) + (lineDr ? 3 : 0);

  // Parenthesised amounts always mean money out.
  if (nonzero[0].negative) expense += 3;

  const amount = nonzero[0].value;
  const type: "income" | "expense" = income > expense ? "income" : "expense";
  return { amount, type };
}

// ---------------------------------------------------------------------------
// Core line parser
// ---------------------------------------------------------------------------

interface DateHit {
  raw: string;
  index: number;
  date: string; // ISO
}

function findValidDates(line: string, dateRe: RegExp): DateHit[] {
  dateRe.lastIndex = 0;
  const hits: DateHit[] = [];
  for (const m of line.matchAll(dateRe)) {
    const date = normalizeStatementDate(m[0]);
    if (date) hits.push({ raw: m[0], index: m.index ?? 0, date });
  }
  return hits;
}

// Replace each date span with an equal number of spaces so that character
// offsets (used for column detection) stay aligned with the original line.
function blankDateSpans(line: string, hits: DateHit[]): string {
  if (hits.length === 0) return line;
  const sorted = [...hits].sort((a, b) => a.index - b.index);
  let out = "";
  let pos = 0;
  for (const h of sorted) {
    out += line.slice(pos, h.index) + " ".repeat(h.raw.length);
    pos = h.index + h.raw.length;
  }
  out += line.slice(pos);
  return out;
}

// Drop stray bare integers (reference numbers, account fragments) when at
// least one properly formatted amount (with '.' or ',') exists on the line.
// Very large bare numbers are kept — they may be legitimate round amounts.
function filterAmountTokens(tokens: AmountToken[]): AmountToken[] {
  const hasPrecise = tokens.some((t) => /[.,]/.test(t.raw));
  if (!hasPrecise) return tokens;
  return tokens.filter((t) => /[.,]/.test(t.raw) || t.value >= 100000);
}

function parseStatementText(text: string, dateRe: RegExp): NormalizedTransaction[] {
  const transactions: NormalizedTransaction[] = [];
  const lines = text.split(/\r?\n|\f/);
  const columns = detectAmountColumns(lines);

  // State for multi-line transactions.
  let pending: { date: string; desc: string } | null = null;
  let orphanDesc: string | null = null;

  const pushTx = (
    date: string,
    rest: string,
    tokens: AmountToken[],
    orphan: string | null,
    rawLine: string
  ) => {
    const cls = classify(rest, tokens, columns);
    if (!cls) return;
    const own = cleanDescription(rest, tokens);
    const desc = (orphan ? `${orphan} ${own}` : own).replace(/\s+/g, " ").trim();
    if (desc.length < 3 || !/[A-Za-z]/.test(desc)) return;
    transactions.push({
      date,
      description: desc,
      amount: cls.amount,
      type: cls.type,
      currency: "NGN",
      raw_row: rawLine.trim(),
    });
  };

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;
    if (SKIP_LINE_RE.test(line)) {
      pending = null;
      orphanDesc = null;
      continue;
    }
    // Pure numbers/punctuation lines are normally noise — EXCEPT when they
    // can be the amounts row of a pending two-line transaction.
    if (!/[A-Za-z]/.test(line) && !pending) continue;

    const dateHits = findValidDates(line, dateRe);
    const blanked = blankDateSpans(line, dateHits);
    const date = dateHits[0]?.date ?? null;
    const allTokens = filterAmountTokens(extractAmounts(blanked));
    const usable = allTokens.filter((t) => t.value > 0 && !isNaN(t.value));

    if (date) {
      if (usable.length > 0) {
        // Full single-line transaction. A preceding text-only line may hold
        // the description (or its first half).
        pushTx(date, blanked, allTokens, orphanDesc, line);
        pending = null;
        orphanDesc = null;
      } else {
        // Date + description, amounts expected on a following line.
        const own = cleanDescription(blanked, []);
        const parts = [orphanDesc, own].filter((s): s is string => !!s && s.length >= 3);
        pending = { date, desc: parts.join(" ").trim() };
        orphanDesc = null;
      }
    } else if (usable.length > 0) {
      if (pending) {
        // Amounts line completing a pending date+description line.
        const own = cleanDescription(blanked, allTokens);
        const desc = [pending.desc, own].filter(Boolean).join(" ").trim();
        const cls = classify(blanked, allTokens, columns, pending.desc);
        if (cls && desc.length >= 3 && /[A-Za-z]/.test(desc)) {
          transactions.push({
            date: pending.date,
            description: desc.replace(/\s+/g, " ").trim(),
            amount: cls.amount,
            type: cls.type,
            currency: "NGN",
            raw_row: `${pending.desc} | ${line}`.trim(),
          });
        }
        pending = null;
        orphanDesc = null;
      }
      // Orphan amounts with no pending date: ignore.
    } else {
      // Text-only line: possible description for a neighbouring transaction.
      const t = cleanDescription(blanked, []);
      if (t.length >= 3 && /[A-Za-z]/.test(t) && !DESC_BLOCK_RE.test(t)) {
        if (pending) {
          pending.desc = `${pending.desc} ${t}`.trim();
        } else {
          orphanDesc = orphanDesc ? `${orphanDesc} ${t}` : t;
        }
      }
    }
  }

  return transactions;
}

export function parsePdfText(text: string): NormalizedTransaction[] {
  return parseStatementText(text, DEFAULT_DATE_RE);
}

/**
 * Variant of parsePdfText that accepts a bank-specific date pattern.
 * Used by src/lib/parsing/banks/* parsers.
 */
export function parsePdfTextWithDatePattern(
  text: string,
  datePattern: string | RegExp
): NormalizedTransaction[] {
  const source = typeof datePattern === "string" ? datePattern : datePattern.source;
  const re = new RegExp(`(?:${source})`, "gi");
  return parseStatementText(text, re);
}
