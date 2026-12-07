# TAXwise

**Your freelance tax assistant for Africa** — upload bank statements, get transactions auto-categorized, track deductible expenses, and see a realistic estimate of what you owe (and what deductions save you) before you ever talk to a tax officer.

> ⚠️ **TAXwise is not a tax authority and not a licensed tax practitioner.** Estimates are for planning only. Always have a qualified tax professional review reports before filing. See [Disclaimer](#disclaimer).

## Live

https://taxwise-liard.vercel.app

## What it does

1. **Upload** — CSV or PDF bank statements (scanned PDFs handled via OCR)
2. **Parse** — generic + bank-specific parsers for GTBank, Access, Zenith, UBA, FirstBank, Kuda, OPay, Moniepoint
3. **Categorize** — keyword rules → AI fallback (OpenRouter / NVIDIA NIM / OpenAI) → user rules
4. **Manage** — edit, delete, attach receipts, mark deductible, custom rules
5. **Report** — tax estimate (with vs. without deductions → "you save ₦X"), YoY comparison, VAT estimate, remittance schedule, CSV export, print, accountant pack
6. **Share** — read-only report links for accountants (tokenized, expiring, revocable)
7. **Privacy** — full data export, account deletion, rate-limited uploads

## Supported countries

| Country | Status | Engine | Currency | Tax authority | VAT |
|---|---|---|---|---|---|
| 🇳🇬 Nigeria | ✅ Live | PIT bands + CRA + pension/NHF/NHIS reliefs (Finance Act 2023) | ₦ NGN | FIRS | 7.5% |
| 🇬🇭 Ghana | ✅ Live | PAYE bands + NHIL/GetFund/COVID levies | ₵ GHS | GRA | 15% |
| 🇰🇪 Kenya | ✅ Live | PAYE bands + NHIF/NSSF | KSh KES | KRA | 16% |

Country is set per user in **Settings → Country**. Engines live in `src/lib/tax/countries/` — adding a country = one config file + keyword pack, not a rewrite.

### Roadmap
- South Africa (SARS tables, VAT 15%) — Paystack-supported
- UK (HMRC Making Tax Digital — needs Stripe/Paddle billing)
- US (federal + state — separate product decision)
- Francophone Africa (Côte d'Ivoire, Senegal — needs French i18n)

## Architecture

```
src/
  lib/
    tax/            # Country layer: types.ts (TaxEngine), registry.ts, countries/{ng,gh,ke}.ts
    parsing/        # Banks parsers (banks/) + keyword/rules engine + utils
    server/         # analysis-engine, ai-categorizer, ocr, pdf-parser, email, rate-limit
    bank-connectors/# Mono/Okra/OnePipe stubs (interface ready, keys needed)
    workspaces/     # Team schema + types (scaffolded, paused)
  app/
    api/            # upload-statement, queue-analysis, billing, webhooks, account, cron/tax-reminders
    dashboard/      # page, transactions, uploads, reports, report, deductibles, analysis, rules, settings
    shared-report/  # tokenized read-only report links
  components/       # Dashboard, Transactions, Common (TaxDisclaimer), Layout
supabase/
  migrations/       # Schema + RLS (users, transactions, accounts, profiles, receipts,
                    #   subscriptions, shared_reports, deduction_reviews, workspaces)
```

### Key design decisions

- **Country layer** — `TaxEngine` interface (`estimate*`, `remittanceSchedule`, `vatRate`, `disclaimer`) + `getTaxEngine(countryCode)` registry. Reports resolve engine from `profile.country_code`.
- **AI provider-agnostic** — `AI_PROVIDER` env: `openrouter` | `nvidia` | `openai` (auto-detects first available key). OpenAI-compatible endpoints; models via `*_MODEL` env.
- **OCR fallback** — scanned PDFs → pdfjs renders pages → tesseract.js OCR → same parser. Triggers when extracted text < 200 chars.
- **Bank parsers win only if better** — generic parser always runs; bank parser result used only if it extracts more transactions.
- **Disclaimer everywhere** — reports, shared links, deductibles, analysis, deadline banner, privacy, terms.

## Setup

```bash
npm install
cp .env.example .env.local   # fill in values
npm run dev                  # http://localhost:3000
```

### Environment variables

| Var | Required | Purpose |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | ✅ | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | ✅ | Legacy anon JWT (not `sb_publishable_`) |
| `SUPABASE_SERVICE_ROLE_KEY` | ✅ | Legacy service-role JWT |
| `AI_PROVIDER` | optional | `openrouter` (default if key set) / `nvidia` / `openai` |
| `OPENROUTER_API_KEY` | optional | Enables AI categorization |
| `OPENROUTER_MODEL` | optional | Default `deepseek/deepseek-chat-v3-0324:free` |
| `NVIDIA_API_KEY` / `NVIDIA_MODEL` | optional | NVIDIA NIM fallback |
| `OPENAI_API_KEY` / `OPENAI_MODEL` | optional | OpenAI fallback |
| `RESEND_API_KEY` + `CRON_SECRET` | optional | Deadline reminder emails |
| `PAYSTACK_SECRET_KEY` / `PAYSTACK_PUBLIC_KEY` | paused | Billing (code complete) |
| `MONO_*` / `OKRA_*` / `ONEPIPE_*` | paused | Bank sync connectors |

### Database

Supabase (Postgres + RLS). Apply migrations:

```bash
node scripts/apply-migrations.cjs
```

All tables have row-level security keyed to `auth.uid()`.

## Scripts

```bash
npm run dev        # dev server
npm run build      # production build (use --webpack if Turbopack has FS issues)
npm test           # jest — parsing, tax engine, categorization
npm run lint       # eslint
node scripts/e2e-test.cjs   # production e2e (set APP_URL)
```

## Disclaimer

TAXwise provides **estimates and organization tools only**. Tax law is complex and jurisdiction-specific; rates and rules change. TAXwise is **not a tax authority, not a licensed tax practitioner, and not a substitute for professional advice**. Reports are planning aids — have a qualified tax officer or accountant review them before filing.

## License

MIT — see [LICENSE](LICENSE).

---

*Built for freelancers and SMEs who deserve to keep more of what they earn.*
