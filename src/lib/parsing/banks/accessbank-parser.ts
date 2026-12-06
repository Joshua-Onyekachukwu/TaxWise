import { BankStatementParser } from './types';
import { NormalizedTransaction } from '../../csv-adapters/types';
import { parseBankStatement } from './utils';

/**
 * Access Bank statement parser (formerly Diamond Bank).
 *
 * Documented layout:
 *   Date | Narration/Description | Debit | Credit | Balance
 * Dates are numeric, usually dd/mm/yyyy. Money columns may print a value in
 * only one of Debit/Credit per row, with a running Balance last.
 */
export class AccessBankParser implements BankStatementParser {
  bankIdentifier = 'accessbank';

  compatibilityTest = /Access\s+Bank|Diamond\s+Bank/i;

  // dd/mm/yyyy family first (Access' dominant format), then alpha variants.
  private static readonly DATE_PATTERN =
    '\\d{1,2}[\\/\\-.]\\d{1,2}[\\/\\-.]\\d{2,4}' +               // 15/01/2024, 15-01-2024, 15.01.24
    '|\\d{4}[\\/\\-.]\\d{1,2}[\\/\\-.]\\d{1,2}' +               // 2024-01-15
    '|\\d{1,2}[-\\s]+[A-Za-z]{3,9}\\.?,?\\s*[-\\s]*\\d{2,4}' +  // 15 Jan 2024
    '|[A-Za-z]{3,9}\\.?\\s+\\d{1,2},?\\s*\\d{2,4}';             // Jan 15, 2024

  parse(text: string): NormalizedTransaction[] {
    return parseBankStatement(text, AccessBankParser.DATE_PATTERN);
  }
}
