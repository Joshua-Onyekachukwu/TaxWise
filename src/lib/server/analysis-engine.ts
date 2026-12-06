import { KEYWORD_RULES } from "./tax-constants";
import { categorizeWithAI, isAIEnabled } from "./ai-categorizer";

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
    const categoryById = new Map<string, CategoryRow>(
      (categories || []).map((c: CategoryRow) => [c.id, c])
    );
    const uncategorized = categoryByName.get("Uncategorized");

    // User-defined rules take precedence over built-in keyword rules
    const { data: userRules } = await this.supabase
      .from("rules")
      .select("match_pattern, action_category_id, action_deductible")
      .eq("user_id", userId);

    const compiledRules = (userRules || [])
      .filter((r: any) => r.match_pattern && r.action_category_id)
      .map((r: any) => ({
        pattern: String(r.match_pattern).toLowerCase(),
        categoryId: r.action_category_id,
        deductible: r.action_deductible,
      }));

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
    // Transactions the rules couldn't place — candidates for AI categorization
    const unmatched: { updateIndex: number; tx: any }[] = [];

    for (const tx of transactions) {
      const desc = (tx.description || "").toLowerCase();
      let categoryId: string | null = null;
      let deductible = false;
      let matched = false;

      // 1. User rules (substring match on description)
      for (const rule of compiledRules) {
        if (desc.includes(rule.pattern)) {
          categoryId = rule.categoryId;
          const cat = categoryById.get(rule.categoryId);
          deductible = rule.deductible ?? cat?.is_deductible ?? false;
          matched = true;
          break;
        }
      }

      // 2. Built-in keyword rules
      if (!matched) {
        for (const { rule, regexes } of RULE_MATCHERS) {
          if (regexes.some(re => re.test(desc))) {
            const cat = categoryByName.get(rule.category);
            categoryId = cat?.id ?? null;
            deductible = rule.is_deductible === true;
            matched = true;
            break;
          }
        }
      }

      const isUncategorized = !categoryId;
      if (isUncategorized) categoryId = uncategorized?.id ?? null;
      // Income transactions are never deductible
      if (tx.type === 'income') deductible = false;

      updates.push({
        id: tx.id,
        category_id: categoryId,
        is_deductible: deductible,
        status: 'approved',
      });
      if (isUncategorized) unmatched.push({ updateIndex: updates.length - 1, tx });
    }

    // 3b. Optional AI pass: categorize what the keyword rules missed.
    // No-op unless OPENAI_API_KEY is set; never throws.
    if (isAIEnabled() && unmatched.length > 0 && categories && categories.length > 0) {
      try {
        const aiResults = await categorizeWithAI(
          unmatched.map(u => ({
            description: u.tx.description || "",
            amount: Number(u.tx.amount) || 0,
            type: u.tx.type,
          })),
          categories as { id: string; name: string; type?: string; is_deductible?: boolean }[]
        );
        for (const [idx, result] of aiResults) {
          if (result.categoryName === "Uncategorized") continue;
          const cat = categoryByName.get(result.categoryName);
          if (!cat) continue;
          const u = unmatched[idx];
          if (!u) continue;
          updates[u.updateIndex].category_id = cat.id;
          updates[u.updateIndex].is_deductible =
            u.tx.type === 'income' ? false : result.isDeductible && cat.is_deductible !== false;
        }
      } catch (err) {
        console.error("AI categorization skipped:", err);
      }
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

    // 4. Detect transfers between the user's own accounts:
    //    expense + income pair, same amount, dates within 4 days.
    await this.detectTransfers(userId, uploadId);

    // 5. Generate summary
    await this.generateSummary(uploadId, userId);

    return { count: transactions.length };
  }

  private async detectTransfers(userId: string, uploadId: string) {
    // Candidate pool: this upload's transactions + user's other recent transactions
    const since = new Date(Date.now() - 180 * 864e5).toISOString().split("T")[0];
    const { data: pool } = await this.supabase
      .from("transactions")
      .select("id, amount, type, date, bank_account_id, is_transfer, transfer_match_id")
      .eq("user_id", userId)
      .gte("date", since)
      .eq("is_transfer", false);

    if (!pool || pool.length < 2) return;

    const matched = new Set<string>();
    const pairs: { a: any; b: any }[] = [];

    for (const tx of pool) {
      if (matched.has(tx.id) || tx.is_transfer) continue;
      const days = (d: string) => new Date(d).getTime() / 864e5;
      const partner = pool.find((o: any) =>
        !matched.has(o.id) && o.id !== tx.id &&
        o.type !== tx.type &&
        Math.abs(Number(o.amount) - Number(tx.amount)) < 0.01 &&
        Math.abs(days(o.date) - days(tx.date)) <= 4 &&
        // Transfers happen between DIFFERENT accounts (or manual entries with no account)
        (o.bank_account_id !== tx.bank_account_id || !o.bank_account_id || !tx.bank_account_id)
      );
      if (partner) {
        pairs.push({ a: tx, b: partner });
        matched.add(tx.id);
        matched.add(partner.id);
      }
    }

    for (const { a, b } of pairs) {
      await this.supabase.from("transactions")
        .update({ is_transfer: true, transfer_match_id: b.id })
        .eq("id", a.id);
      await this.supabase.from("transactions")
        .update({ is_transfer: true, transfer_match_id: a.id })
        .eq("id", b.id);
    }
  }

  async generateSummary(uploadId: string, userId: string) {
    const { data: transactions } = await this.supabase
      .from("transactions")
      .select(`
        amount, type, date, description, is_deductible, is_transfer, category_id,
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
      if (tx.is_transfer) continue; // internal transfers aren't income/expense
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
