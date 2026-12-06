import { BankStatementParser } from './types';
import { NormalizedTransaction } from '../../csv-adapters/types';
import { parseBankStatement } from './utils';

/**
 * GTBank (Guaranty Trust Bank) statement parser.
 *
 * Documented layout:
 *   DATE | DESCRIPTION | DEBIT | CREDIT | BALANCE
 * Dates are typically printed as "15-Jan-2024" (dd-Mmm-yyyy) or dd/mm/yyyy.
 * Debit and credit are separate columns — only one is populated per row —
 * followed by a running balance. The shared statement parser detects the
 * column headers and assigns each amount to debit/credit/balance by position.
 */
export class GTBankParser implements BankStatementParser {
  bankIdentifier = 'gtbank';

  compatibilityTest = /Guaranty Trust|GTBank|GT Bank|gtb\./i;

  // dd-Mmm-yyyy ("15-Jan-2024"), dd/mm/yyyy, dd-mm-yyyy plus fallbacks.
  private static readonly DATE_PATTERN =
    '\\d{1,2}[-\\s]+[A-Za-z]{3,9}\\.?,?\\s*[-\\s]*\\d{2,4}' + // 15-Jan-2024 / 15 Jan 2024
    '|\\d{1,2}[\\/\\-.]\\d{1,2}[\\/\\-.]\\d{2,4}' +             // 15/01/2024, 15-01-24, 15.01.2024
    '|\\d{4}[\\/\\-.]\\d{1,2}[\\/\\-.]\\d{1,2}' +               // 2024-01-15
    '|[A-Za-z]{3,9}\\.?\\s+\\d{1,2},?\\s*\\d{2,4}';             // Jan 15, 2024

  parse(text: string): NormalizedTransaction[] {
    return parseBankStatement(text, GTBankParser.DATE_PATTERN);
  }
}
