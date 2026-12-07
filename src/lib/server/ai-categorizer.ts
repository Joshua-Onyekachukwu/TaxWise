/**
 * Optional AI categorization layer.
 *
 * When an LLM provider key is configured (OPENROUTER_API_KEY, NVIDIA_API_KEY,
 * or OPENAI_API_KEY — first match wins, or force via AI_PROVIDER),
 * transactions that the keyword rules could not categorize are sent to an
 * LLM in batches of up to BATCH_SIZE, capped at MAX_AI_BATCHES calls per
 * upload (~150 transactions).
 *
 * Everything here is defensive: any failure returns an empty map so the
 * pipeline falls back to rules-only behavior. Never throws, never logs
 * the API key. Only merchant descriptions are sent (already in DB).
 */

export interface AICategorizeInput {
  description: string;
  amount: number;
  type: "income" | "expense" | string;
}

export interface AICategoryOption {
  id: string;
  name: string;
  type?: string;
  is_deductible?: boolean;
}

export interface AICategorizeResult {
  /** 0-based index into the input batch */
  index: number;
  categoryName: string;
  isDeductible: boolean;
  confidence: number; // 0..1
}

const BATCH_SIZE = 50;
const MAX_AI_BATCHES = 3; // cost guard: ~150 transactions per upload
const REQUEST_TIMEOUT_MS = 15_000;
const DEFAULT_MODEL = "gpt-4o-mini";
const OPENAI_URL = "https://api.openai.com/v1/chat/completions";

// OpenAI-compatible providers. Resolution order: explicit AI_PROVIDER env,
// then whichever API key is present (OpenRouter > NVIDIA > OpenAI).
// All three accept the same chat/completions request shape.
interface AIProvider {
  name: string;
  url: string;
  apiKey: string;
  model: string;
}

function resolveProvider(): AIProvider | null {
  const explicit = (process.env.AI_PROVIDER || "").toLowerCase();
  const candidates: AIProvider[] = [
    {
      name: "openrouter",
      url: "https://openrouter.ai/api/v1/chat/completions",
      apiKey: process.env.OPENROUTER_API_KEY || "",
      model: process.env.OPENROUTER_MODEL || "deepseek/deepseek-chat-v3-0324:free",
    },
    {
      name: "nvidia",
      url: "https://integrate.api.nvidia.com/v1/chat/completions",
      apiKey: process.env.NVIDIA_API_KEY || "",
      model: process.env.NVIDIA_MODEL || "meta/llama-3.3-70b-instruct",
    },
    {
      name: "openai",
      url: OPENAI_URL,
      apiKey: process.env.OPENAI_API_KEY || "",
      model: process.env.OPENAI_MODEL || DEFAULT_MODEL,
    },
  ];
  if (explicit) {
    const p = candidates.find(c => c.name === explicit);
    return p && p.apiKey ? p : null;
  }
  return candidates.find(c => c.apiKey) ?? null;
}

export function isAIEnabled(): boolean {
  return resolveProvider() !== null;
}

/** Parse the model's message content into per-transaction results. Tolerates
 * markdown fences and trailing junk; drops malformed entries. */
export function parseAIResponse(content: string): AICategorizeResult[] {
  if (!content) return [];
  let text = content.trim();
  // Strip markdown code fences if present
  const fence = text.match(/^```(?:json)?\s*([\s\S]*?)```\s*$/);
  if (fence) text = fence[1].trim();

  // Find the JSON array (or object with results/items key)
  const arrayStart = text.indexOf("[");
  const arrayEnd = text.lastIndexOf("]");
  let parsed: unknown = null;
  if (arrayStart !== -1 && arrayEnd > arrayStart) {
    try {
      parsed = JSON.parse(text.slice(arrayStart, arrayEnd + 1));
    } catch {
      parsed = null;
    }
  }
  if (parsed === null) {
    try {
      parsed = JSON.parse(text);
    } catch {
      return [];
    }
    if (Array.isArray(parsed)) {
      // ok
    } else if (parsed && typeof parsed === "object") {
      const obj = parsed as Record<string, unknown>;
      const inner = obj.results ?? obj.items ?? obj.categorizations;
      parsed = Array.isArray(inner) ? inner : [];
    } else {
      return [];
    }
  }
  if (!Array.isArray(parsed)) return [];

  const results: AICategorizeResult[] = [];
  for (const raw of parsed) {
    if (!raw || typeof raw !== "object") continue;
    const r = raw as Record<string, unknown>;
    const idx = Number(r.index ?? r.i ?? r.id);
    const cat = r.category_name ?? r.category ?? r.categoryName;
    if (!Number.isInteger(idx) || idx < 0 || typeof cat !== "string" || !cat.trim()) continue;
    const conf = Number(r.confidence);
    results.push({
      index: idx,
      categoryName: cat.trim(),
      isDeductible: Boolean(r.is_deductible ?? r.isDeductible ?? r.deductible),
      confidence: Number.isFinite(conf) ? Math.max(0, Math.min(1, conf)) : 0.5,
    });
  }
  return results;
}

function buildMessages(
  batch: AICategorizeInput[],
  categories: AICategoryOption[]
): { role: string; content: string }[] {
  const catList = categories
    .map(c => `- ${c.name}${c.type ? ` (${c.type})` : ""}${c.is_deductible ? " [deductible]" : ""}`)
    .join("\n");

  const txList = batch
    .map(
      (t, i) =>
        `${i}. [${t.type}] ${Number(t.amount).toLocaleString("en-NG", { maximumFractionDigits: 2 })} — ${String(t.description || "").slice(0, 120)}`
    )
    .join("\n");

  const system = [
    "You are a Nigerian tax accountant categorizing bank transactions.",
    "Assign each transaction the single best category from the list below.",
    "Use the category name exactly as written. If nothing fits well, use \"Uncategorized\".",
    "Set is_deductible=true only for expenses that are ordinary and necessary business expenses under Nigerian PIT rules; income is never deductible; personal/entertainment spending is not deductible.",
    "confidence is 0..1 for how sure you are. Respond with ONLY a JSON object {\"categorizations\":[...]}, no prose, no markdown.",
  ].join(" ");

  const user = [
    `Categories:\n${catList}`,
    `Transactions:\n${txList}`,
    "Return ONLY JSON like {\"categorizations\":[{\"index\":0,\"category_name\":\"...\",\"is_deductible\":false,\"confidence\":0.9}]} with exactly ${batch.length} entries.",
  ].join("\n\n");

  return [
    { role: "system", content: system },
    { role: "user", content: user },
  ];
}

async function callProvider(
  messages: { role: string; content: string }[],
  provider: AIProvider
): Promise<AICategorizeResult[]> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const res = await fetch(provider.url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${provider.apiKey}`,
        // OpenRouter recommends these for rankings; harmless elsewhere.
        ...(provider.name === "openrouter"
          ? { "HTTP-Referer": "https://taxwise-liard.vercel.app", "X-Title": "TAXwise" }
          : {}),
      },
      body: JSON.stringify({
        model: provider.model,
        messages,
        temperature: 0,
        response_format: { type: "json_object" },
      }),
      signal: controller.signal,
    });
    if (!res.ok) return [];
    const data = await res.json();
    const content = data?.choices?.[0]?.message?.content;
    return typeof content === "string" ? parseAIResponse(content) : [];
  } catch {
    return [];
  } finally {
    clearTimeout(timer);
  }
}

async function categorizeBatchWithRetry(
  batch: AICategorizeInput[],
  categories: AICategoryOption[]
): Promise<AICategorizeResult[]> {
  const provider = resolveProvider();
  if (!provider) return [];
  const messages = buildMessages(batch, categories);

  let results = await callProvider(messages, provider);
  // Retry once if the response yielded nothing parseable
  if (results.length === 0) {
    results = await callProvider(messages, provider);
  }
  return results;
}

/**
 * Categorize transactions with an LLM. Returns a map keyed by the ORIGINAL
 * index into `transactions` (callers should pass only the uncategorized
 * subset and keep a parallel array of original ids). Empty map on any error
 * or when no provider key is configured.
 */
export async function categorizeWithAI(
  transactions: AICategorizeInput[],
  categories: AICategoryOption[]
): Promise<Map<number, AICategorizeResult>> {
  const out = new Map<number, AICategorizeResult>();
  if (!isAIEnabled() || transactions.length === 0 || categories.length === 0) {
    return out;
  }

  const batches = Math.min(MAX_AI_BATCHES, Math.ceil(transactions.length / BATCH_SIZE));

  for (let b = 0; b < batches; b++) {
    const start = b * BATCH_SIZE;
    const slice = transactions.slice(start, start + BATCH_SIZE);
    const results = await categorizeBatchWithRetry(slice, categories);
    for (const r of results) {
      const globalIdx = start + r.index;
      if (globalIdx >= 0 && globalIdx < transactions.length && r.index < slice.length) {
        if (!out.has(globalIdx)) out.set(globalIdx, r);
      }
    }
  }

  return out;
}
