# TAXwise — Product Audit & Completion Plan

> **📌 STATUS UPDATE (current):** The audit below reflects the pre-launch state. Since then the app **builds, deploys, and passes production e2e** at https://taxwise-liard.vercel.app. All migrations applied; core pipeline verified. See `README.md` for current features, supported countries (NG/GH/KE), env vars, and roadmap.

**Date:** 2026-12-04
**Auditor:** Devin (SWE-2)
**Repository:** https://github.com/Joshua-Onyekachukwu/TaxWise
**Scope:** Full repository audit, technical assessment, gap analysis, and execution plan for a production launch on Vercel + a new Supabase project.

> **Status legend used throughout:** ✅ Complete & verified · 🟡 Implemented but unverified / partially working · 🔴 Broken · ⬜ Missing · ❓ Requires product clarification

---

## 1. Executive Summary

TAXwise is a Nigerian-market tax assistant for freelancers and small businesses. The intended workflow is: **sign up → upload bank statements (CSV/PDF) → automated categorization & deductible detection → review → generate tax report.**

**The honest headline: the application cannot currently build, cannot deploy, and its core pipeline is broken end-to-end.** The repository contains a real, thoughtful architecture (Next.js + Supabase + edge functions) and a substantial amount of partially-built work, but several generations of contradictory code were left behind:

- `next build` **fails** on a syntax error (`RecentTransactions.tsx:66`).
- The database migrations **cannot be applied cleanly** to a fresh Supabase project (duplicate `bank_accounts` table with two different schemas, references to tables that are never created, duplicate/conflicting RLS policies, a broken SQL function).
- The `upload-statement` edge function is **dead on arrival**: it queries a non-existent `accounts` table, its PDF bank-parser registry has mismatched imports/exports that will fail at module load, and its CSV parser is an empty stub.
- The analysis engine's **categorization logic was deleted** mid-refactor — transactions are inserted but never categorized, so `is_deductible`, `category_id`, and all downstream features have no data to work with.
- The dashboard's data query references a `user_id` column that does not exist on `upload_summaries`, so the dashboard permanently renders the empty state even when data exists.
- `vercel.json` is configured as a generic Node/SPA deployment, not a Next.js deployment.

**Bottom line:** this is a salvage-and-completion project, not a polish project. The schema design, RLS approach, edge-function architecture, and UI shell are worth preserving. Roughly 60–70% of the *intended* product exists only as scaffolding. The good news: nothing here requires a rewrite — it requires consolidation, repair, and completion of the pipeline.

**Estimated shape of work:** ~4–6 milestones. The critical path is: fix build → rewrite migrations cleanly → repair the upload→parse→categorize→summarize pipeline → wire the dashboard/deductibles/reports pages to real data → deploy.

---

## 2. Reconstructed Product Vision

### 2.1 What the docs say (evidence)

The repository contains two generations of product documents:

**Generation 1 — "CSV-first tax chat assistant" (v3 spec)**
- `.trae/documents/taxwise-prd.md`, `.trae/documents/PRODUCT_SPECIFICATION.md`, `docs/design/ai-chat-integration.md`
- Vision: chat-first UI ("Financial Detective" AI persona), CSV upload → parse → categorize → chat-driven review → PDF tax report + accountant CSV pack. Nigeria-first (NGN, PITA/Finance Act 2023 tax logic in `src/lib/tax-context/`).

**Generation 2 — Dashboard-centric workflow (current direction)**
- `PRODUCT_STATUS.md` (v0.5.0, Feb 2026), `MASTER_WORK_PLAN.md`, `PRODUCT_ROADMAP.md`, `PHASE_2_RECOVERY_PLAN.md`, `RECOVERY_AND_REFINEMENT_PLAN.md`, `UPLOAD_REFINEMENT_PLAN.md`, `IMPLEMENTATION_PLAN.md`, `BILLING_STRATEGY copy.md`
- Vision: `Sign In → Dashboard → Upload Statements (CSV/PDF) → Run Analysis → View Analysis/Deductions/Report`. AI chat explicitly **deprioritized/removed** (git history: `cb3b781 feat: Taxwise MVP - Deductibles System, AI Removal`, `ee19be0 cleanup AI remnants`).
- Monetization: phased — free beta now, Paystack subscriptions later (`BILLING_STRATEGY copy.md`).

### 2.2 Reconstructed vision (recommended canonical interpretation)

TAXwise helps **Nigerian freelancers, gig workers, and small business owners** turn messy bank statements into:
1. A categorized transaction ledger,
2. A list of potential tax-deductible expenses they can review/override,
3. A tax-ready summary/report (PDF/CSV) they can hand to an accountant or use for filing.

Core value proposition: *"Upload your statement, and Taxwise tells you what you earned, spent, and what you can write off — then produces the report."*

### 2.3 Vision uncertainties (flagged, not assumed)

- ❓ **Chat vs. dashboard:** The v3 spec made AI chat the *primary* interface; the latest docs demoted it. All AI chat code/deps appear removed. **Recommendation:** ship the dashboard flow; treat chat as a P3 future feature. Needs your confirmation.
- ❓ **Multi-file "Analysis Sessions":** Multiple plan documents describe a staged multi-upload → "Run Analysis" session model (`analysis_sessions` table, `UPLOAD_REFINEMENT_PLAN.md`), but the code half-implements it inconsistently. Needs a product decision (see §23).
- ❓ **PDF scope:** Plans assume text-based PDFs for major Nigerian banks with regex parsers for ~8 banks; scanned PDFs (OCR) explicitly deferred. Reasonable for MVP — confirm.

---

## 3. Target Users & Primary Use Cases

| User | Primary use case |
|---|---|
| Freelancer / creator (primary) | Upload 1–3 bank statements per period; see income/expense breakdown; identify deductible costs (internet, software, transport); export a report for their accountant. |
| Small business owner | Same, plus multiple accounts and manual transaction entry; review/override categorization. |
| Individual with side income | Simpler: upload statement, see summary and deductible estimate. |

**Primary journeys (as designed):**
1. Sign up (email or Google) → onboarding (user type, currency, tax year) → dashboard empty state → upload statement → analysis → dashboard charts → deductibles review → report download.
2. Returning user → dashboard → filter by account → review transactions → generate report.

---

## 4. Technology Stack & Architecture

| Layer | Technology | Evidence |
|---|---|---|
| Framework | **Next.js 16.1.6**, App Router, Turbopack | `package.json`, `next.config.ts` (empty config) |
| UI | React 19, Tailwind CSS v4, "Trezo" template design system, ApexCharts, shadcn-style tokens | `src/app/globals.css`, `components.json` |
| Language | TypeScript (strict) | `tsconfig.json` |
| Backend | Supabase: Postgres + Auth + Storage + **Edge Functions** (Deno) | `supabase/` |
| Edge functions | `upload-statement`, `queue-analysis` | `supabase/functions/` |
| Payments | Paystack (stubbed) | `src/lib/billing/*`, `src/app/api/billing/*`, `src/app/api/webhooks/paystack/*` |
| Reports | jsPDF + jspdf-autotable, csv-stringify (client-side, currently unused) | `src/lib/reports/*` |
| Parsing | `pdf-parse` + per-bank regex parsers (edge); `papaparse`/`csv-parse` deps present | `supabase/functions/_shared/parsing/*` |
| Hosting target | Vercel (broken config — see §11/§17) | `vercel.json` |
| Tests | Jest + ts-jest (1 test file), Cypress specs (no config/deps), Deno tests in edge functions | `jest.config.js`, `cypress/`, `test/` |

**Architecture pattern (intended):** Browser → Supabase Edge Function (`upload-statement`) parses file → writes `uploads` + `transactions` → invokes `queue-analysis` → `AnalysisEngine` categorizes & writes `upload_summaries` → dashboard reads summaries. Next.js API routes only for billing/webhooks. Auth via `@supabase/ssr` cookie sessions + `middleware.ts` route protection.

---

## 5. Repository Structure & Important Modules

```
Taxwise/
├── src/
│   ├── app/                      # Next.js App Router
│   │   ├── page.tsx              # Marketing landing page
│   │   ├── layout.tsx            # Root layout (fonts, Toaster, LoadingProvider)
│   │   ├── middleware.ts         # src/middleware.ts — auth guard (src/middleware.ts)
│   │   ├── auth/{sign-in,sign-up,forgot-password,update-password,callback}
│   │   ├── forgot-password/ , update-password/   # DUPLICATE auth pages (root level)
│   │   ├── api/billing/checkout/route.ts         # STUB
│   │   ├── api/webhooks/paystack/route.ts        # HMAC verify OK, no DB writes
│   │   └── dashboard/
│   │       ├── page.tsx           # Dashboard (server component → getDashboardStats)
│   │       ├── layout.tsx         # DashboardLayout (sidebar+header)
│   │       ├── uploads/{page,create/page,[id]/page}
│   │       ├── analysis/page.tsx  # Client-side charts over ALL transactions
│   │       ├── deductibles/page.tsx # Client page, wrong columns
│   │       ├── report/page.tsx    # rpc('generate_tax_report') — broken fn
│   │       ├── reports/page.tsx   # PLACEHOLDER (alert())
│   │       ├── transactions/{page,new/page}     # Not in sidebar nav
│   │       └── settings/page.tsx  # Rules CRUD + disabled billing/profile
│   ├── components/               # Auth, Common (landing), Dashboard, Layout, Home
│   ├── lib/
│   │   ├── supabase/{client,server}.ts           # Standard @supabase/ssr setup
│   │   ├── schemas.ts            # zod auth/onboarding schemas
│   │   ├── parsing/              # ⚠ DEAD CODE duplicated from edge functions
│   │   ├── csv-adapters/         # ⚠ DEAD CODE (GenericAdapter unused)
│   │   ├── tax-context/          # Nigerian tax constants + calculator (unused)
│   │   ├── reports/              # csv/pdf generators (unused)
│   │   ├── billing/              # config/access/paystack stubs (unused)
│   │   ├── mock-data/ , countries/ng/            # ⚠ DEAD CODE
│   │   └── utils.ts              # cn()
│   └── middleware.ts
├── supabase/
│   ├── config.toml               # Local dev config; broken fn reference
│   ├── migrations/               # 13 files — several broken/conflicting (see §11)
│   └── functions/
│       ├── upload-statement/     # 🔴 broken (accounts table, parser imports, schema)
│       ├── queue-analysis/       # 🟡 no auth check; wrong ID semantics
│       ├── _shared/analysis/engine.ts   # Categorization gutted; summary writer OK-ish
│       ├── _shared/parsing/      # Two incompatible parser generations (see §9)
│       └── _shared/csv-adapters/ # GenericAdapter exists but NOT wired into ParserFactory
├── docs/design/ai-chat-integration.md   # Design doc for removed AI chat
├── .trae/documents/              # Original product specs & plans (12 docs)
├── cypress/e2e/                  # 2 specs, no config, no cypress dependency
├── test/pdf-parser.test.ts       # Broken test (feeds non-PDF to pdf-parse)
├── scripts/                      # generate-mock-data.ts, test-parsing.ts (same flaw)
└── *.md (root)                   # ~10 overlapping plan/status docs
```

---

## 6. Existing Features & Implementation Status

| # | Feature | Status | Evidence / Notes |
|---|---|---|---|
| 1 | Email/password auth | 🟡 | `SignInForm`/`SignUpForm` use supabase-js correctly; zod validation; BUT build broken, unverified end-to-end |
| 2 | Google OAuth | 🟡 | `signInWithOAuth` wired; requires Supabase + Google Cloud config (not in repo) |
| 3 | Auth route protection | 🟡 | `src/middleware.ts` guards `/dashboard`, `/api/*`; excludes `api/webhooks` |
| 4 | Onboarding (user type/currency/tax year) | 🟡 | `WelcomeBanner.tsx` OnboardingForm → `profiles` update; `user_type` col exists via migration |
| 5 | Password reset | 🟡 | Implemented **twice** (`/auth/forgot-password`+`/auth/update-password` and `/forgot-password`+`/update-password`); sign-in links to `/auth/*` variant |
| 6 | Auth callback (OAuth/code exchange) | 🟡 | `src/app/auth/callback/route.ts` standard; redirect target `/auth/auth-code-error` page does not exist |
| 7 | File upload UI | 🔴 | `StatementUploader` — no file-type/size validation, hardcoded `selectedAccountId='1'`, invokes broken edge function |
| 8 | Bank account management | 🔴 | Three inconsistent implementations: `accounts` table (AccountSelector/CreateAccountModal — table doesn't exist), `bank_accounts` w/ `bank_name` (BankAccountManager), `bank_accounts` w/ `institution_name` (AccountFilter) |
| 9 | CSV parsing | 🔴 | Edge `ParserFactory` returns stub returning `[]`; `GenericAdapter` written but never wired in |
| 10 | PDF parsing | 🔴 | Edge `bankParsers` registry has broken imports/exports → module fails to load; two incompatible parser APIs (`IBankParser` vs `BankStatementParser`) |
| 11 | Transaction deduplication | 🟡 | `fingerprint` column + SHA-256 logic exists in edge fn, unreachable due to earlier failures; index exists |
| 12 | Categorization engine | 🔴 | `AnalysisEngine.runAnalysis` fetches pending txns then **does nothing** — categorization block removed (`engine.ts:71` "rest of the analysis logic will be added back here"); `KEYWORD_RULES` unused |
| 13 | Summary generation (`upload_summaries`) | 🟡 | `generateSummary` logic is reasonable but writes `analysis_session_id` (column existence depends on broken migration pair) and dashboard can't read it (no `user_id` col) |
| 14 | Internal transfer detection | ⬜ | Columns exist (`is_transfer`, `transfer_match_id`); zero implementation |
| 15 | Dashboard stats/charts | 🔴 | `getDashboardStats` queries nonexistent `upload_summaries.user_id` → always empty; `deductibleSeries` passes objects to a numeric chart; `RecentTransactions` ignores props & refetches |
| 16 | Analysis page | 🟡 | Client-fetches ALL transactions (no pagination), works only if data exists; categorization absent |
| 17 | Deductibles page | 🔴 | Queries `debit`/`credit` columns that don't exist; lists ALL transactions not just deductible; dark theme inconsistent |
| 18 | Tax report (`/dashboard/report`) | 🔴 | `generate_tax_report()` SQL fn references `credit`/`debit` cols → runtime failure |
| 19 | Reports page (`/dashboard/reports`) | 🔴 | Pure placeholder — `alert("Generating report...")`; jsPDF/csv generators unused |
| 20 | Manual transaction entry | 🔴 | Inserts `source:'manual'` — column doesn't exist → fails |
| 21 | Upload history | 🔴 | `UploadsList` reads `file_name`; schema column is `filename` |
| 22 | Upload detail + "Run Analysis" | 🔴 | Calls `/api/analysis/run` — **route does not exist** |
| 23 | Transactions pages | 🟡 | Functional-ish queries but orphaned (not in sidebar) |
| 24 | Settings → rules CRUD | 🟡 | `rules` table + RLS exist; UI wired; rules are never *applied* by the engine |
| 25 | Settings → billing/profile | 🟡 | Explicitly disabled placeholders |
| 26 | Billing/Paystack | 🔴 | Checkout route is a stub returning a fake URL; webhook verifies signature but does nothing; `lib/billing/*` unused; `config.toml` references nonexistent `paystack-webhook` function |
| 27 | Landing page | 🟡 | Full marketing page (Hero/Benefits/Features/LiveDashboard/Users/Testimonials/Pricing/Cta/Footer); broken mobile logo (`logo-icon.svg` missing); ToS/Privacy `#` links on sign-up |
| 28 | AI chat | ⬜ (removed) | All code removed; deps remain; design doc retained |
| 29 | Nigerian tax calculator | 🟡 | `TaxCalculator` + Finance Act constants exist, well-formed, **completely unused** |
| 30 | Report generators (PDF/CSV) | 🟡 | `lib/reports/*` implemented client-side, unused; PDF uses `N` instead of `₦` |

---

## 7. Completed Functionality (verified by inspection)

- Supabase JS client setup (browser + server + middleware) — standard, correct pattern.
- `profiles` table + `handle_new_user` trigger + RLS for core tables — sound design.
- Zod-validated auth forms with loading/error states.
- Onboarding form writing to `profiles`.
- Rules CRUD UI + `rules`/`categories` schema.
- `AnalysisEngine.generateSummary` aggregation logic (income/expense/by_category/by_month/top_merchants/largest_transactions/quality_flags) — genuinely decent, once reachable.
- 8 bank-specific PDF regex parser *files* exist (varying quality; two incompatible API generations).
- `GenericAdapter` CSV column-mapping logic — decent design, unwired.
- Nigerian tax law constants + graduated-band calculator — unused asset.
- jsPDF report generator — functional code, unused.
- Dashboard component library (stat cards, ApexCharts wrappers, skeletons) — presentable.

---

## 8. Incomplete Functionality

1. **Categorization engine** — the single most important missing piece. `runAnalysis` is a hollow shell.
2. **CSV parsing pipeline** — adapter exists, never invoked; `ParserFactory` stub returns `[]`.
3. **PDF parsing pipeline** — parser registry broken; two API generations coexist.
4. **Analysis sessions** — schema half-migrated (`analysis_session_id` on summaries, nothing else); engine/upload/queue disagree on IDs.
5. **Internal transfer detection & dedup UX** — columns exist, no logic.
6. **Report generation/download** — generators exist client-side, pages are placeholders.
7. **Billing** — intentionally stubbed per billing strategy ("disabled during beta").
8. **Deductible review workflow** — `deduction_reviews` table + RLS exist; no UI writes to it; engine never sets statuses (`business/mixed/personal`).

---

## 9. Broken Functionality & Identified Bugs

### Build/deploy blockers
- 🔴 **`next build` fails.** `src/components/Dashboard/Finance/RecentTransactions.tsx:66` has an `import` statement mid-file → Turbopack parse error (verified by running the build).
- 🔴 **Type errors:** `src/app/dashboard/page.tsx:46` passes `transactions` prop to `RecentTransactions` which accepts none; Cypress specs fail typecheck (`cy` undefined — Cypress isn't even a dependency); `tsc --noEmit` also fails across `supabase/functions/**` (Deno globals) and `cypress/**` because `tsconfig.json` includes `**/*.ts`.
- 🔴 **`vercel.json` is wrong for Next.js** — declares `@vercel/node` build of `package.json` + SPA rewrite to `/index.html`. Will not produce a working Next deployment.

### Database blockers (fresh Supabase project)
- 🔴 `bank_accounts` created **twice with incompatible schemas**: `20240523000004_add_multi_account.sql` (`institution_name`, `account_name`, `currency`, FK→`profiles`) vs `20260226160336_create_bank_accounts_table.sql` (`bank_name`, `account_name`, `account_number`, FK→`auth.users`). Second `CREATE TABLE` fails on a clean run.
- 🔴 `20260219120000_update_summaries_link.sql` references `analysis_sessions` — **table never created anywhere** → migration fails.
- 🔴 `20260310140000_enable_rls.sql` does `ALTER TABLE accounts` — **`accounts` table never created** → fails. It also creates **duplicate RLS policies** on tables that already have them (different names, so they'd apply — including a `categories ... USING (true)` policy that makes all categories world-readable, and an `upload_summaries` policy referencing nonexistent `user_id`).
- 🔴 Two migrations share the timestamp `20260219120000` (`update_summaries_link`, `revert_summaries_link`) → ordering is filename-dependent and fragile; net effect leaves `upload_summaries` keyed by `analysis_session_id` with no `user_id`.
- 🔴 `generate_tax_report()` sums `credit`/`debit` columns that don't exist on `transactions` (schema has `amount`+`type`).
- 🔴 Schema drift between code and DB: edge fn inserts `uploads.file_name`/`account_id`/`error_details`; schema has `filename`, `file_url NOT NULL`, `account_id`, `bank_account_id`. Frontend reads `file_name`, `filename`, `account_id`, `bank_account_id`, `institution_name`, `bank_name` interchangeably.
- 🔴 `transactions/new` inserts `source:'manual'` — no such column.
- 🔴 `upload_summaries.user_id` referenced by `getDashboardStats` and the 20260310 RLS policy — column doesn't exist.

### Backend/function blockers
- 🔴 `upload-statement` edge fn queries `.from('accounts')` — table doesn't exist → **every upload returns 403**.
- 🔴 `supabase/functions/_shared/parsing/banks/index.ts` imports `GTBankParser`, `KudaBankParser`, `OPayParser`, `UBABankParser` — files export `GtbankParser`, `KudaParser`, `OpayParser`, `UbaParser` → ES module link failure → **entire function fails to boot** (verified via `tsc`; Deno behaves the same for missing named exports).
- 🔴 Even if imports resolved, `pdf-parser.ts` calls `parser.compatibilityTest`/`parser.parse(text)→NormalizedTransaction[]`, but bank parsers implement `isApplicable()`/`parse()→{accountInfo, transactions}` — incompatible interfaces.
- 🔴 `ParserFactory`'s CSV branch is a stub returning `[]` → CSV uploads yield zero transactions.
- 🔴 `uploads` insert omits `file_url` (NOT NULL, no default) → insert fails even past parsing.
- 🔴 `queue-analysis` has **no authentication/authorization check** — any caller can trigger analysis for arbitrary `uploadId`/`userId` (IDOR; Supabase `verify_jwt` default may require *a* JWT but not *ownership*).
- 🔴 `queue-analysis`/`runAnalysis` ID mismatch: invoked with `uploadId`, engine treats it as `analysis_session_id` and queries nonexistent `uploads.analysis_session_id`.
- 🔴 Categorization logic removed from `AnalysisEngine` — nothing sets `category_id`/`is_deductible`; `status` stays `pending_review` forever.
- 🔴 `/api/analysis/run` route referenced by upload detail page — doesn't exist.
- 🔴 `api/billing/checkout` returns a fake Paystack URL; webhook logs events only.

### Frontend bugs
- 🔴 Dashboard permanently empty (`upload_summaries.user_id` missing).
- 🔴 `deductibleSeries` = `Object.values(by_category)` → array of `{amount,percent}` objects fed to a numeric radial chart.
- 🔴 `RecentTransactions` ignores its `transactions` prop and refetches client-side (double fetch, inconsistent data source).
- 🔴 `UploadsList` shows `file_name` (undefined) — column is `filename`.
- 🔴 `DeductiblesPage` uses `debit`/`credit` (nonexistent) and lists every transaction.
- 🔴 `ReportPage` RPC fails (bad SQL fn); `/dashboard/reports` is an `alert()`.
- 🔴 `AccountSelector`+`CreateAccountModal` target nonexistent `accounts` table; `AccountFilter` selects `institution_name` while `BankAccountManager` uses `bank_name`.
- 🔴 `transactions/new` insert fails (`source` column).
- 🔴 Onboarding `full_name` collected at signup is never persisted (`handle_new_user` only inserts id+email; `profiles` has no name column — though `user_metadata.full_name` is read by WelcomeBanner, which works).
- 🟡 Auth pages duplicated at `/auth/*` and root; `/auth/auth-code-error` target missing; sign-up ToS/Privacy links are `#`.
- 🟡 Mobile nav logo `/images/logo-icon.svg` missing → broken image.
- 🟡 "View Demo Dashboard" link in `ActiveEmptyState` is a dead `<span>`.

---

## 10. Missing Features

| Feature | Why needed | Complexity |
|---|---|---|
| Working categorization (rules + optional AI) | Core value prop | Medium |
| Working CSV parse path (wire `GenericAdapter` + papaparse) | Primary input format per docs | Low–Medium |
| Working PDF parse path (fix parser registry, one API) | Secondary input format | Medium |
| Internal transfer detection | Correct income/expense totals | Medium |
| Deductible review workflow (`deduction_reviews` writes, business/mixed/personal) | Core review loop | Medium |
| Report generation UI + download (use existing generators or server-side) | Core deliverable | Medium |
| Transaction editing/recategorization | Users must fix AI/rule mistakes | Low–Medium |
| Pagination/filtering on transactions & analysis pages | Performance + usability | Low |
| Legal pages (ToS, Privacy) | Launch requirement | Low (content needed) |
| Email verification decision + password policy | Auth hardening | Low |
| Billing (Paystack checkout + webhook → `profiles.plan_id`) | Monetization — **can defer post-launch per billing strategy** | Medium |
| Storage bucket for uploaded files + RLS | Currently files aren't persisted at all | Low |
| Error monitoring (Sentry or similar) | Production ops | Low |

---

## 11. Database & Supabase Assessment

### 11.1 Intended schema (from migrations + code)

`profiles` (user_id, email, country_code, currency_code, tax_year_start, plan_id, subscription_status, paystack_*, user_type) · `bank_accounts` (conflicted) · `uploads` (user_id, filename/file_name?, file_url NOT NULL, file_type, status, account_id/bank_account_id?, parsing_profile) · `transactions` (user_id, upload_id, date, description, amount, type, currency, category_id, is_deductible, deductible_confidence, raw_row, status, fingerprint, is_transfer, transfer_match_id) · `categories` (user_id nullable=system, name, type, is_system_default, is_deductible) · `rules` · `upload_summaries` · `deduction_reviews` · `reports` · `ai_audit_logs` · `tax_settings` · `reminders` · `analysis_sessions` (referenced, never created) · `accounts` (referenced everywhere, never created)

### 11.2 Verdict

The *design* is good (normalized ledger, fingerprints, summaries for dashboard perf, RLS everywhere). The *migration history* is not replayable: it reflects at least three parallel development tracks ("accounts" vs "bank_accounts"; "upload-centric" vs "session-centric" summaries; two bank-parser APIs). **For the new Supabase project, do NOT try to replay these files — write a single consolidated, ordered migration set.**

### 11.3 Specific problems

- Duplicate `bank_accounts` DDL (two shapes).
- `analysis_sessions` and `accounts` referenced but undefined.
- Conflicting summary linkage (upload_id vs analysis_session_id) across same-timestamp migrations.
- `categories` SELECT policy `USING (true)` in `20260310140000` would expose all users' custom categories (in addition to duplicating earlier policies).
- `upload_summaries` has no `user_id` — dashboard and the later RLS policy both assume it does.
- No indexes on `transactions(user_id,date)`, `transactions(upload_id)`, `uploads(user_id)` beyond fingerprint; no unique constraint on fingerprint (dedup is check-then-insert → race-prone).
- `tax_settings` and `reminders` tables exist but **no application code uses them** — decide keep (future) or drop.
- `ai_audit_logs` unused (AI removed).
- Storage: no bucket definitions/migrations; upload flow never writes files to storage (only parses the buffer) — original file is lost.
- `config.toml`: `[functions.paystack-webhook]` points to nonexistent dir; `site_url`/redirect URLs are localhost-only; `enable_confirmations=false`; `seed.sql` referenced but absent.

---

## 12. Authentication & Security Assessment

**Strengths**
- `@supabase/ssr` cookie-based sessions done correctly (client/server/middleware trio).
- Middleware protects `/dashboard` and `/api/*`; webhooks excluded appropriately.
- RLS enabled on all core tables with `auth.uid()=user_id` ownership checks — the right model.
- Edge function uses service-role client **server-side only**; user JWT verified via `auth.getUser`.
- Paystack webhook verifies `x-paystack-signature` HMAC-SHA512 before processing.
- No secrets in frontend code; only `NEXT_PUBLIC_*` Supabase vars exposed (correct).

**Weaknesses / risks**
- 🔴 `queue-analysis` lacks ownership checks → IDOR (trigger analysis on others' uploads).
- 🔴 `upload-statement` has a dev auth bypass (`X-Dev-Secret` + `ENV=development`) — fine locally, must be impossible in prod (verify `ENV` is never `development` on hosted project; better: remove or gate behind `supabase status` local-only).
- 🔴 `categories` world-readable policy (see §11).
- 🟡 Password reset flow duplicated; email confirmation disabled (`enable_confirmations=false`) — decide policy.
- 🟡 `minimum_password_length=6` — weak for a financial app; recommend 8+.
- 🟡 No rate limiting on app API routes (only Supabase auth limits); upload endpoint has no file size/type caps beyond edge runtime limits.
- 🟡 `uploads.file_url NOT NULL` suggests files were meant to be stored — currently nothing is persisted, so there's no audit trail of source documents (privacy/compliance gap for a tax product).
- 🟡 `raw_row` JSONB stores full transaction rows — fine, but note PII retention.
- 🟡 Dependency audit not run (`npm audit`) — several deprecated transitive deps flagged during install.

---

## 13. UI/UX Assessment

### What works
- Coherent "Trezo" design system: Tailwind v4 tokens (`primary-600 #4936f5`, purple accents), consistent card/radius/spacing language on dashboard pages.
- Dashboard shell (sidebar + header + page titles) is clean and navigable.
- Skeleton loaders exist (`Skeleton`, `LoadingProvider`, `GlobalLoadingIndicator`).
- Empty state (`ActiveEmptyState`) is genuinely good — clear CTA + 3-step value props.
- Onboarding banner is well-designed (gradient card, contextual states).
- ApexCharts wrappers are properly `dynamic(..., {ssr:false})`.

### What's weak/broken
- 🔴 **Two visual languages collide:** dashboard pages are light-themed (`bg-white dark:bg-[#0c1427]`), but `StatementUploader`, `UploadsList`, `DeductiblesPage`, `ReportPage`, `CreateAccountModal`, auth-forgot pages use hardcoded `bg-gray-800/900` dark styling → jarring inconsistency.
- 🔴 Dead ends everywhere: "Run Analysis"→404, "View Demo Dashboard"→dead span, Reports→`alert()`, ToS/Privacy→`#`, profile menu shows hardcoded "User"/"T".
- 🔴 No Transactions entry in sidebar though pages exist.
- 🟡 Hardcoded fake trends ("+0%", "-0%", "15%") on stat cards.
- 🟡 Header avatar/name never populated from profile.
- 🟡 `Inter` font referenced in chart config but never loaded (Geist is); Material Symbols + RemixIcon via render-blocking CDN links.
- 🟡 Forms lack consistent validation patterns (some zod, mostly raw).
- 🟡 Mobile: sidebar collapses correctly in CSS, but several tables (`DeductiblesPage`, uploads) will overflow on small screens; no responsive table strategy.
- 🟡 Toast usage inconsistent (react-hot-toast in uploader only; `alert()` elsewhere).
- 🟡 Accessibility: icon-only buttons lack aria-labels in places; color-only status indicators; focus states minimal.

**Design direction recommendation:** keep the Trezo-derived light dashboard theme as canonical; rebuild the dark components to match; establish one button/input/table/modal pattern; add a proper empty/error/loading state per data view. Do not introduce a new design system — consolidate the existing one.

---

## 14. Performance & Code Quality Assessment

- 🔴 **Build is broken** (see §9) — nothing ships until fixed.
- 🟡 Dashboard does multi-query aggregation server-side but queries a broken column; once fixed it should aggregate `upload_summaries` rows in JS — acceptable at MVP scale; add DB-side aggregation later.
- 🟡 `analysis/page.tsx` and `transactions/page.tsx` fetch **all** rows client-side — will not scale; needs pagination + server-side aggregation.
- 🟡 Edge function inserts transactions in one batch — fine; but no chunking for very large statements.
- 🔴 **Massive dead code:** `src/lib/parsing/**` (banks, ParserFactory), `src/lib/csv-adapters/**`, `src/lib/tax-context/**`, `src/lib/reports/**`, `src/lib/mock-data/**`, `src/lib/countries/**`, `src/lib/billing/**` (all unused), components `UploadModal`, `TransactionList`, `AnalysisPreview`, `RecentFiles`, `BankAccountManager`, `StatCard`(verify), `GlobalLoadingIndicator`(check usage). Two parallel parser implementations (src vs edge) guarantee drift.
- 🔴 **Unused dependencies:** `@ai-sdk/openai`, `@ai-sdk/react`, `ai`, `openai`, `zustand`, `papaparse`, `csv-parse`, `react-dropzone`, `react-range`, `swiper`, `@faker-js/faker`, `pdf.js-extract`, `paystack-sdk`, `@headlessui/react`, `radix-ui`, `date-fns`(verify), `jspdf`+`jspdf-autotable` (used only by dead lib). Removing shrinks bundle & audit surface.
- 🟡 `pdf-parser.ts` duplicated verbatim in `src/lib` and `supabase/functions/_shared` — consolidate to edge-only.
- 🟡 `globals.css` carries ~430 lines of template CSS (navbar/sidebar RTL rules, swiper) mostly unused.
- 🟡 Inconsistent data-access patterns: server actions vs client supabase queries vs (dead) API routes — pick server actions + edge functions.
- 🟡 `deno.json` start task points to nonexistent `functions/index.ts`.
- 🟡 No logging strategy beyond `console.*`/`Logger` in functions.

---

## 15. Third-Party Integrations & Dependencies

| Integration | State | Needed for launch? |
|---|---|---|
| Supabase (new project) | Required — user must create | Yes — URL + anon + service-role keys |
| Vercel | Required — user must connect repo | Yes |
| Google OAuth | Code ready; needs Google Cloud client + Supabase provider config | Yes (or disable provider) |
| Paystack | Stubbed; billing strategy says defer | No (P3) — keep disabled |
| OpenAI / AI SDK | Deps present, all code removed | No (unless AI categorization fallback wanted — recommend rules-only for MVP, AI later) |
| OCR (Tesseract/etc.) | Not implemented | No — out of MVP scope |
| Email/SMTP | Supabase default; confirmation disabled | Decide: enable confirmations → may need custom SMTP for deliverability |
| Analytics/monitoring | None | Recommended: Vercel Analytics + Sentry (free tiers) |

---

## 16. New Supabase Migration Plan

**Do not replay existing migrations.** Write a fresh ordered set:

1. `0001_extensions.sql` — `uuid-ossp`/`pgcrypto`.
2. `0002_profiles.sql` — profiles + `handle_new_user` trigger (extend to capture `full_name` from `raw_user_meta_data`).
3. `0003_bank_accounts.sql` — **single canonical table**: `id, user_id→auth.users, bank_name, account_name, account_number?, currency default 'NGN', timestamps` + RLS (decide `bank_name`+`account_number` — used by newer code path).
4. `0004_uploads.sql` — `id, user_id, bank_account_id→bank_accounts (nullable), filename, file_url (nullable until storage wired), file_type check(csv,pdf), status check, parsing_profile jsonb, error_details text, timestamps` + RLS.
5. `0005_categories.sql` — categories + seed system defaults (user_id NULL) + RLS (system defaults readable by all authenticated; user rows private).
6. `0006_transactions.sql` — normalized ledger + `fingerprint` + `is_transfer`/`transfer_match_id` + `category_id`, `is_deductible`, `deductible_confidence`, `raw_row`, `status` + indexes `(user_id,date)`, `(upload_id)`, unique-ish fingerprint handling + RLS.
7. `0007_rules.sql`, `0008_deduction_reviews.sql`, `0009_reports.sql` — as designed, RLS via ownership joins.
8. `0010_upload_summaries.sql` — **add `user_id` column** (denormalized for cheap dashboard reads) + keep per-upload/session linkage decision pending §23; RLS on `user_id`.
9. `0011_billing.sql` — `plan_id`, `subscription_status`, paystack fields on profiles (or `subscriptions` table per billing doc — recommend profiles columns for MVP simplicity).
10. `0012_functions.sql` — fixed `generate_tax_report()` using `amount`/`type`; optional `updated_at` triggers.
11. **Decision items:** `analysis_sessions` (implement or drop), `tax_settings`/`reminders`/`ai_audit_logs` (keep-or-drop), storage bucket `statements` (private) + storage RLS policies.

Auth config: Site URL + redirect URLs for prod domain; enable email confirmations (recommend yes); Google provider; password min length 8.

---

## 17. Vercel Deployment Architecture

- **Fix `vercel.json`** — delete it or replace with a minimal config; Vercel auto-detects Next.js. Current file will break deployment.
- Connect GitHub repo → Vercel project; framework preset Next.js; `npm run build`.
- Env vars (Production + Preview separated):
  - `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` (new project)
  - `SUPABASE_SERVICE_ROLE_KEY` (server-only, if any route needs it — prefer edge functions)
  - `NEXT_PUBLIC_APP_URL` / `NEXT_PUBLIC_SITE_URL`
  - `NEXT_PUBLIC_BILLING_ENABLED=false`, Paystack keys only when billing activates
  - `OPENAI_API_KEY` only if AI categorization is added
- Domains: assign prod domain; add to Supabase redirect allow-list.
- Previews: use a **separate Supabase dev/staging project or branch** — do not point preview deploys at prod DB.
- Monitoring: Vercel Analytics + function logs; Sentry recommended.
- Rollback: Vercel instant rollback per deployment; DB migrations are forward-only — keep them additive.

---

## 18. Feature Gap Analysis

**Retain:** auth flows, onboarding, dashboard shell, rules CRUD, summary aggregation logic, bank parser *concept*, CSV adapter *concept*, tax calculator, report generators, landing page.

**Improve:** upload UX (validation, account selection, staging), dashboard data correctness, transactions/analysis pagination, error messaging, theme consistency, auth page dedup.

**Complete (P0/P1):** build fix, consolidated migrations, edge-function pipeline (accounts→bank_accounts, parser registry fix, CSV wiring, file_url/storage), categorization engine restore, upload_summaries.user_id + dashboard query, deductibles page rewrite, reports page + download, `/api/analysis/run` or equivalent, transactions `source` column or remove field, UploadsList filename fix, queue-analysis auth + ID fix.

**Missing essential:** legal pages, email-confirmation decision, storage persistence of source files, transaction recategorization UI, empty/error states polish, mobile table handling.

**Security/reliability:** queue-analysis authz, categories RLS fix, fingerprint unique constraint, env separation, remove dev bypass, dependency cleanup, npm audit.

**UX:** unify theme, real user name/avatar, working nav (add Transactions or remove pages), kill dead buttons/links, consistent toasts, form validation, skeletons everywhere data loads.

**Infra:** vercel.json fix, env matrix, Supabase auth URLs, storage bucket, monitoring.

**Future (P3):** AI chat return, AI categorization fallback, OCR for scanned PDFs, Paystack billing activation, accountant-pack exports, multi-currency, team accounts.

---

## 19. Prioritised Implementation Backlog

### P0 — Critical (launch blockers)
1. Fix `RecentTransactions.tsx` mid-file import + `dashboard/page.tsx` prop type error → green `next build`.
2. Consolidate & rewrite migrations for clean Supabase deploy (§16); fix `generate_tax_report()`.
3. Fix `upload-statement`: `accounts`→`bank_accounts`, parser registry exports/interfaces, wire `GenericAdapter`+papaparse for CSV, set `file_url`/filename correctly, persist file to storage.
4. Fix `queue-analysis`: auth + ownership check, correct ID semantics (upload vs session — decide).
5. Restore categorization in `AnalysisEngine` (keyword rules → category_id + is_deductible; keep AI out for MVP).
6. Add `user_id` to `upload_summaries`; fix `getDashboardStats`; fix `deductibleSeries` shape.
7. Delete/fix `vercel.json`.
8. Exclude `supabase/**`, `cypress/**`, `test/**` from app tsconfig (or separate tsconfigs) so typecheck/build is clean.

### P1 — Essential (core experience complete)
9. Rewrite upload page: file validation, real account selector (`bank_accounts`), staging list, error states.
10. Rewrite Deductibles page (real columns, filters, deductible toggle, `deduction_reviews` writes).
11. Build Reports page + working download (CSV via `csv-generator`, PDF via `pdf-generator` or server-side).
12. Fix `/dashboard/report` or consolidate to one reports route; remove orphan/duplicate routes (`report` vs `reports`, `/auth/*` vs root auth pages, unused transactions pages decision).
13. Fix UploadsList (`filename`), upload detail page (real analysis trigger), transactions pages (`source` col or remove; add to nav or remove).
14. Onboarding: persist `full_name`; header shows real user; fix mobile logo; ToS/Privacy pages + links.
15. RLS audit pass on new schema; categories policy fix; fingerprint unique index.
16. Empty/loading/error states across all data views; theme unification (light dashboard).

### P2 — Important
17. Internal transfer detection heuristic.
18. Transaction editing/recategorization + pagination everywhere.
19. Analysis session model decision & implementation (if multi-file staging chosen).
20. Remove dead code & unused deps; `npm audit`; consolidate duplicated parsers/libs to edge-only.
21. Email confirmations ON + custom SMTP decision; password min 8.
22. Monitoring (Vercel Analytics + Sentry).
23. Cypress/Jest revival or removal — pick one real E2E path.

### P3 — Future
24. Paystack billing per `BILLING_STRATEGY copy.md`.
25. AI categorization fallback + chat.
26. OCR/vision for scanned PDFs; accountant pack; multi-currency.

---

## 20. Detailed Development Roadmap

**M0 — Repo hygiene & green build** *(days)*
- Fix the two type/parse errors; split tsconfig (`tsconfig.json` app-only, `tsconfig.edge.json`/`supabase` excluded or Deno-aware); remove or fix `vercel.json`; `npm run build` green locally.
- Deliverable: buildable repo, no behavior change.

**M1 — Database foundation (new Supabase)**
- Write consolidated migrations (§16), apply to fresh project via Supabase CLI, verify RLS with test users.
- Decide: analysis_sessions yes/no; storage bucket; tax_settings/reminders/ai_audit_logs keep/drop.
- Deliverable: reproducible `supabase db reset` → working schema.

**M2 — Pipeline repair (the core)**
- Edge fn: auth via bank_accounts, storage upload, parser registry unification (one `IBankParser` API), CSV via GenericAdapter+papaparse, correct uploads columns, fingerprint dedup, queue-analysis secured + correct IDs.
- Engine: restore rule-based categorization (KEYWORD_RULES → categories), is_deductible flags, summary upsert keyed correctly, status transitions.
- Deliverable: upload CSV+PDF → transactions categorized → summary written → verified in DB.

**M3 — Product surface completion**
- Upload UX rebuild; dashboard reads real summaries; Deductibles review loop; Reports + downloads; upload detail/analysis trigger; transactions nav decision; auth page dedup; legal pages; onboarding name.
- Deliverable: full happy-path journey working in dev against new Supabase.

**M4 — Quality & launch prep**
- RLS/security pass, error states, responsive tables, theme unification, dead-code/deps cleanup, env matrix, Vercel deploy + prod validation, monitoring.
- Deliverable: production URL live, launch checklist signed off.

*(Billing = M5/post-launch per strategy.)*

---

## 21. Testing & QA Strategy

- **Unit:** Jest for parsers (fix `pdf-parser.test.ts` to feed real PDF fixtures — add `test-data/` PDFs), GenericAdapter mapping, fingerprint, tax calculator; Deno tests for edge functions run via `deno test` (already partially present — fix imports).
- **Integration:** Supabase local (`supabase start`) — migration replay test, RLS tests with two users (cross-user read/write must fail), edge function invoke tests.
- **E2E:** pick ONE — recommend Playwright (Cypress specs are unrunnable: no config/deps/`cy.login`). Cover: signup→onboarding→upload CSV→dashboard shows data→deductibles toggle→report download.
- **Manual/UAT checklist** per feature in §6 table.
- **Production validation:** post-deploy smoke test on real domain — auth, upload, dashboard, report; verify no service-role key in client bundle (`next build` output + grep).

---

## 22. Production Launch Checklist

- [ ] `next build` clean; `tsc` clean for app code
- [ ] Migrations apply to fresh Supabase project; RLS verified cross-user
- [ ] Edge functions deployed (`upload-statement`, `queue-analysis`); secrets set (`SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, optional `OPENAI_API_KEY`, `DEV_SECRET` unset in prod)
- [ ] `config.toml` cleaned (remove paystack-webhook block or add the function; set prod site_url/redirects — note: hosted project config lives in dashboard, not this file)
- [ ] Vercel env vars set for Production **and** Preview (separate Supabase project for previews)
- [ ] Google OAuth configured end-to-end (or provider disabled)
- [ ] Email confirmations decision implemented; redirect URLs allow-listed
- [ ] Storage bucket `statements` private + policies; upload persists file
- [ ] No dead nav/buttons; ToS/Privacy live; sign-up legal links fixed
- [ ] Error monitoring live; logs reviewed after deploy
- [ ] `npm audit` reviewed; unused deps removed
- [ ] Sample-data smoke: `public/sample-data/*.csv` uploads parse correctly

---

## 23. Technical Risks & Unresolved Questions

**Risks**
- PDF parsing realism: regex parsers for 8 Nigerian banks are unverified against real statements; generic fallback is naive. Expect iterative parser work post-launch. Mitigation: ship CSV-first (per product docs' own MVP assumption), treat PDF as best-effort with clear errors.
- Scale: client-side full-table fetches will break on large histories — pagination is P1.
- Migration rewrite risk: consolidating schema may orphan data in the OLD Supabase project — confirm no production data needs migrating (new account implies fresh start; verify).
- Edge function cold starts + 150s limits on huge PDFs — chunk or queue later.
- Two parser API generations suggest parallel-agent drift; consolidation must pick ONE interface.

**Questions for you (decisions needed)**
1. **Scope:** Dashboard flow only (recommended), or resurrect the v3 chat-first UX?
2. **Analysis sessions:** implement the multi-file staged "Run Analysis" model, or simplify to per-upload auto-analysis? (Affects schema + UX significantly.)
3. **Old data:** is there real user data in the current Supabase project to migrate, or is greenfield OK?
4. **Accounts:** keep `bank_accounts` (bank+account label) — confirm dropping the `accounts` concept entirely.
5. **Billing:** confirm deferred to post-launch (per `BILLING_STRATEGY` Phase 1 free beta).
6. **AI:** rules-only categorization for MVP (recommended, zero marginal cost) vs. OpenAI fallback for unmatched transactions?
7. **Accounts/services you must provide:** new Supabase project keys, Vercel access/token, domain choice, Google OAuth credentials, Paystack keys (later), OpenAI key (only if #6 = yes).
8. **Email confirmation:** enable (recommended) — requires SMTP config for reliable delivery.

---

## 24. Recommended Definition of Done

TAXwise v1.0 is done when a new user can: sign up (email or Google) → complete onboarding → create a bank account → upload a CSV (and supported-bank PDF) → see categorized transactions → view correct dashboard aggregates → review/override deductibles → download a tax report — all on the production Vercel URL backed by the new Supabase project, with RLS verified, no dead controls, and a repeatable migration path. Billing, AI chat, OCR, and advanced tax packs are explicitly post-v1.

---

*End of audit. Awaiting approval before implementation (Phase 9 gate).*
