# CLAUDE.md - Brand Violation AM Screen

## Project Overview

Internal brand protection dashboard for detecting, reviewing, and acting on brand violations across Amazon and Walmart marketplaces. It is used by enforcement and review teams to compare suspect listings against master products, manage case notes, track enforcement submissions, and generate evidence PDFs.

Key workflows:
- review AM violations and legacy violations
- compare suspect and master products
- manage case data and notes
- manage keyword sets by organization
- submit and track enforcement actions

## Tech Stack

- **Framework:** Next.js 16.1.0-canary.19 with React 19.2.0
- **Language:** TypeScript 5.7.3 with strict mode and `@/*` path alias
- **Styling:** Tailwind CSS 4.1.9
- **UI Components:** Shadcn/ui + Radix UI
- **Database:** PostgreSQL accessed through `pg`, with app tables stored in the `i2oretail_dev` schema
- **Secrets / Infra:** GCP Secret Manager and Cloud SQL connector fallback
- **PDF Export:** jsPDF + html2canvas
- **Charts:** Recharts
- **State:** React state with API-backed persistence
- **Package Manager:** pnpm

## Commands

```bash
pnpm dev
pnpm build
pnpm start
pnpm lint
pnpm db:migrate
```

## Architecture

### Application Shape

The app still renders a single main client component, `components/brand-violation-manager.tsx`, but the data layer is now backend-backed:

1. the UI loads data from Next.js API routes under `app/api/`
2. API routes query PostgreSQL via `lib/db.ts`
3. user changes persist to database tables instead of `localStorage`

### Directory Structure

```text
app/
  api/
    violations/
    legacy-violations/
    keywords/
    case-data/
    user-selections/
    notes/
    enforcement/
  layout.tsx
  page.tsx
  globals.css
components/
  brand-violation-manager.tsx
  theme-provider.tsx
  ui/
lib/
  db.ts
  db-types.ts
  api-mappers.ts
  api-utils.ts
  utils.ts
scripts/
  create-tables.sql
  migrate-csv-to-db.ts
  verify-db-state.ts
docs/
  MIGRATION_PLAN.md
  UAT_Brand_Violation_Manager.md
public/
  images/
  DATA_SCHEMA.md
  AM_SCREEN_REQUIREMENTS.md
```

## Data Model

Primary tables:
- `am_violations`
- `legacy_violations`
- `keywords`
- `case_data`
- `user_selections`
- `note_history`
- `brand_violation_enforcement_queue`
- `product_status_history`

## Data Flow

### Initial Load

- the main table loads AM violations from `/api/violations`
- legacy comparison data loads from `/api/legacy-violations`
- case data, user selections, and enforcement state load from their respective APIs
- keyword data loads on demand when the keyword modal opens

### On-Demand Detail Loading

To reduce startup cost, the AM bootstrap now uses a lighter violations payload for the main table. Full AM record details are loaded on demand from `/api/violations/[suspect_product_code]` when needed by the AM detail modal or PDF export flow.

### Persistence

- case data persists through `/api/case-data/[suspect_product_code]`
- user selections persist through `/api/user-selections`
- notes persist through `case_data` and `note_history`
- keywords persist through `/api/keywords`
- enforcement submissions persist through `/api/enforcement`

## Conventions

- Main client logic still lives in `components/brand-violation-manager.tsx`
- API responses are normalized through `lib/api-mappers.ts`
- Request parsing and error helpers live in `lib/api-utils.ts`
- DB access goes through `lib/db.ts`
- Debug logging uses the `[v0]` prefix

## Important Details

- **Marketplace support:** Amazon and Walmart
- **PDF export limit:** 50 records
- **Pagination default:** 50 records per page
- **Reseller parsing:** comma-separated reseller blobs are split with suffix-aware parsing
- **Enforcement workflow statuses:** `pending`, `in_progress`, `completed`, `cancelled`
- **Performance note:** local `next dev` on Windows/OneDrive is slower than production mode; use `pnpm build && pnpm start` for realistic performance checks

## Key Files To Understand

| File | Purpose |
|------|---------|
| `components/brand-violation-manager.tsx` | main UI, client state, interactions |
| `app/api/violations/route.ts` | lightweight AM list bootstrap |
| `app/api/violations/[suspect_product_code]/route.ts` | full AM detail fetch |
| `lib/db.ts` | PostgreSQL connection management |
| `lib/db-types.ts` | shared DB and API types |
| `scripts/migrate-csv-to-db.ts` | one-time CSV-to-Postgres migration |
| `docs/MIGRATION_PLAN.md` | phased migration plan |
