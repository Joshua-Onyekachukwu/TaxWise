import { KEYWORD_RULES } from "./tax-constants";

// Whole-word/phrase matching so short keywords don't match inside words
// (e.g. "etf" inside "netflix", "train" inside "training").
function keywordRegex(keyword: string): RegExp {
  const escaped = keyword.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(^|[^a-z0-9])${escaped}([^a-z0-9]|$)`, "i");
}

const RULE_MATCHERS = KEYWORD_RULES.map(rule => ({
  rule,
  regexes: rule.keywords.map(keywordRegex),
}));

interface CategoryRow {
  id: string;
  name: string;
  type: string;
  is_deductible: boolean;
}

export class AnalysisEngine {
  private supabase: any;

  constructor(supabaseClient: any) {
    this.supabase = supabaseClient;
  }

  /**
   * Categorize and summarize all transactions belonging to a single upload.
   * Categories are system defaults (user_id IS NULL) plus the user's own.
   */
  async runAnalysis(uploadId: string, userId: string) {
    // 1. Fetch categories visible to this user (system + own)
    const { data: categories, error: catError } = await this.supabase
      .from("categories")
      .select("id, name, type, is_deductible")
      .or(`user_id.is.null,user_id.eq.${userId}`);

    if (catError) {
      console.error("Failed to fetch categories:", catError);
      return { count: 0, error: catError.message };
    }

    const categoryByName = new Map<string, CategoryRow>(
      (categories || []).map((c: CategoryRow) => [c.name, c])
    );
    const uncategorized = categoryByName.get("Uncategorized");

    // 2. Fetch transactions for this upload
    const { data: transactions, error: txError } = await this.supabase
      .from("transactions")
      .select("id, description, date, amount, type, status")
      .eq("upload_id", uploadId)
      .eq("user_id", userId);

    if (txError) {
      console.error("Failed to fetch transactions:", txError);
      return { count: 0, error: txError.message };
    }
    if (!transactions || transactions.length === 0) {
      await this.generateSummary(uploadId, userId);
      return { count: 0 };
    }

    // 3. Categorize each transaction via keyword rules
    const updates: { id: string; category_id: string | null; is_deductible: boolean; status: string }[] = [];

    for (const tx of transactions) {
      const desc = (tx.description || "").toLowerCase();
      let matched: CategoryRow | undefined;
      let deductible = false;

      for (const { rule, regexes } of RULE_MATCHERS) {
        if (regexes.some(re => re.test(desc))) {
          matched = categoryByName.get(rule.category);
          deductible = rule.is_deductible === true;
          break;
        }
      }

      // Income transactions are never deductible
      if (tx.type === 'income') deductible = false;

      updates.push({
        id: tx.id,
        category_id: matched?.id ?? uncategorized?.id ?? null,
        is_deductible: deductible,
        status: 'approved',
      });
    }

    // Batch update in chunks to stay within payload limits
    const CHUNK = 200;
    for (let i = 0; i < updates.length; i += CHUNK) {
      const chunk = updates.slice(i, i + CHUNK);
      // Update individually-grouped: supabase upsert needs all columns; use per-row update via Promise.all
      await Promise.all(chunk.map(u =>
        this.supabase
          .from("transactions")
          .update({ category_id: u.category_id, is_deductible: u.is_deductible, status: u.status })
          .eq("id", u.id)
      ));
    }

    // 4. Generate summary
    await this.generateSummary(uploadId, userId);

    return { count: transactions.length };
  }

  async generateSummary(uploadId: string, userId: string) {
    const { data: transactions } = await this.supabase
      .from("transactions")
      .select(`
        amount, type, date, description, is_deductible, category_id,
        categories (name)
      `)
      .eq("upload_id", uploadId)
      .eq("user_id", userId);

    if (!transactions || transactions.length === 0) return;

    let incomeTotal = 0;
    let expenseTotal = 0;
    let deductibleTotal = 0;
    let uncategorizedCount = 0;
    let duplicateCount = 0;
    let deductibleAmt = 0;
    let personalAmt = 0;
    let uncategorizedAmt = 0;
    const txHashes = new Set<string>();

    const byCategory: Record<string, { amount: number; percent: number }> = {};
    const byMonth: Record<string, { income: number; expense: number }> = {};
    const merchantMap: Record<string, { amount: number; count: number }> = {};

    for (const tx of transactions) {
      const amount = Number(tx.amount);
      const categoryName = tx.categories?.name || 'Uncategorized';

      const txHash = `${tx.date}-${amount}-${tx.description}-${tx.type}`;
      if (txHashes.has(txHash)) duplicateCount++;
      else txHashes.add(txHash);

      if (categoryName === 'Uncategorized' || !tx.category_id) uncategorizedCount++;

      if (tx.type === 'income') {
        incomeTotal += amount;
      } else {
        expenseTotal += amount;
        if (tx.is_deductible) {
          deductibleTotal += amount;
          deductibleAmt += amount;
        } else if (tx.category_id) {
          personalAmt += amount;
        } else {
          uncategorizedAmt += amount;
        }

        if (!byCategory[categoryName]) byCategory[categoryName] = { amount: 0, percent: 0 };
        byCategory[categoryName].amount += amount;
      }

      const month = String(tx.date).substring(0, 7);
      if (!byMonth[month]) byMonth[month] = { income: 0, expense: 0 };
      if (tx.type === 'income') byMonth[month].income += amount;
      else byMonth[month].expense += amount;

      const merchant = (tx.description || '').trim();
      if (merchant) {
        if (!merchantMap[merchant]) merchantMap[merchant] = { amount: 0, count: 0 };
        merchantMap[merchant].amount += amount;
        merchantMap[merchant].count += 1;
      }
    }

    const netTotal = incomeTotal - expenseTotal;
    const taxableIncome = Math.max(0, incomeTotal - deductibleTotal);
    const estimatedTax = taxableIncome * 0.15; // simplified flat rate for MVP

    if (expenseTotal > 0) {
      for (const cat in byCategory) {
        byCategory[cat].percent = Number(((byCategory[cat].amount / expenseTotal) * 100).toFixed(1));
      }
    }

    const topMerchants = Object.entries(merchantMap)
      .map(([name, stats]) => ({ name, ...stats }))
      .sort((a, b) => b.amount - a.amount)
      .slice(0, 5);

    const sortedTxs = [...transactions].sort((a, b) => Number(b.amount) - Number(a.amount));
    const largestTransactions = {
      income: sortedTxs.filter(t => t.type === 'income').slice(0, 5),
      expense: sortedTxs.filter(t => t.type === 'expense').slice(0, 5),
    };

    const summaryData = {
      upload_id: uploadId,
      user_id: userId,
      income_total: incomeTotal,
      expense_total: expenseTotal,
      net_total: netTotal,
      deductible_total: deductibleTotal,
      taxable_income: taxableIncome,
      estimated_tax: estimatedTax,
      by_category: byCategory,
      by_month: byMonth,
      top_merchants: topMerchants,
      largest_transactions: largestTransactions,
      uncategorized_count: uncategorizedCount,
      deductible_breakdown: {
        deductible: deductibleAmt,
        personal: personalAmt,
        review: uncategorizedAmt,
      },
      quality_flags: {
        possible_duplicates: duplicateCount,
        has_uncategorized: uncategorizedCount > 0,
      },
    };

    const { data: existingSummary } = await this.supabase
      .from("upload_summaries")
      .select("id")
      .eq("upload_id", uploadId)
      .maybeSingle();

    if (existingSummary) {
      const { error } = await this.supabase
        .from("upload_summaries")
        .update(summaryData)
        .eq("id", existingSummary.id);
      if (error) console.error("Failed to update upload summary:", error);
    } else {
      const { error } = await this.supabase
        .from("upload_summaries")
        .insert(summaryData);
      if (error) console.error("Failed to insert upload summary:", error);
    }
  }
}
