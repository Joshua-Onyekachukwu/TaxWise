import { BankStatementParser } from './types';
import { NormalizedTransaction } from '../../csv-adapters/types';
import { parseBankStatement } from './utils';

/**
 * Zenith Bank statement parser.
 *
 * Documented layout:
 *   TRANSACTION DATE | DESCRIPTION/NARRATION | DEBIT | CREDIT | BALANCE
 * Zenith prints dates as "15 Jan 2024" (dd Mmm yyyy) on many exports, with
 * numeric dd/mm/yyyy also common. Money columns follow the debit/credit/
 * balance convention.
 */
export class ZenithBankParser implements BankStatementParser {
  bankIdentifier = 'zenithbank';

  compatibilityTest = /Zenith\s+Bank/i;

  // "15 Jan 2024" / "15-Jan-2024" first (Zenith's signature format).
  private static readonly DATE_PATTERN =
    '\\d{1,2}[-\\s]+[A-Za-z]{3,9}\\.?,?\\s*[-\\s]*\\d{2,4}' +  // 15 Jan 2024, 15-Jan-2024
    '|\\d{1,2}[\\/\\-.]\\d{1,2}[\\/\\-.]\\d{2,4}' +             // 15/01/2024, 15-01-2024
    '|\\d{4}[\\/\\-.]\\d{1,2}[\\/\\-.]\\d{1,2}' +               // 2024-01-15
    '|[A-Za-z]{3,9}\\.?\\s+\\d{1,2},?\\s*\\d{2,4}';             // Jan 15, 2024

  parse(text: string): NormalizedTransaction[] {
    return parseBankStatement(text, ZenithBankParser.DATE_PATTERN);
  }
}
