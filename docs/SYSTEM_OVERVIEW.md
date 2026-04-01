# System Overview

## Purpose

The Brand Violation AM Screen is an internal enforcement dashboard for identifying, reviewing, and acting on suspected brand violations across Amazon and Walmart marketplaces.

The system supports:
- AM violation review
- suspect vs master product comparison
- case tracking and note management
- keyword management by organization
- enforcement submission and status tracking
- evidence PDF generation

This document describes the current post-migration architecture after the move from CSV and `localStorage` to PostgreSQL and API-backed persistence.

---

## High-Level Architecture

The application is a Next.js app with a large client-side management component backed by server-side API routes and PostgreSQL.

```text
Browser UI
  -> app/page.tsx
  -> components/brand-violation-manager.tsx
  -> fetch('/api/...') calls

Next.js API Routes
  -> app/api/*
  -> lib/api-utils.ts
  -> lib/api-mappers.ts
  -> lib/db.ts

PostgreSQL
  -> configured application database
  -> i2oretail_dev schema
  -> 8 core tables
```

### Key Design Choice

The UI remains largely centralized in one main client component, but persistence and data loading have been moved behind API routes. This keeps the interaction model mostly unchanged while replacing the old client-only storage architecture.

---

## Core Technologies

- **Framework:** Next.js 16.1.0-canary.19
- **UI Runtime:** React 19.2.0
- **Language:** TypeScript 5.7.3
- **Styling:** Tailwind CSS 4
- **Component Library:** Shadcn/ui + Radix UI
- **Database:** PostgreSQL
- **DB Access:** `pg`
- **Secret Access:** GCP Secret Manager
- **Cloud SQL Fallback:** `@google-cloud/cloud-sql-connector`
- **PDF Generation:** `jspdf` + `html2canvas`

---

## Directory Map

```text
app/
  api/
    case-data/
    enforcement/
    keywords/
    legacy-violations/
    notes/
    user-selections/
    violations/
  globals.css
  layout.tsx
  page.tsx

components/
  brand-violation-manager.tsx
  theme-provider.tsx
  ui/

docs/
  MIGRATION_PLAN.md
  SYSTEM_OVERVIEW.md
  UAT_Brand_Violation_Manager.md

lib/
  api-mappers.ts
  api-utils.ts
  db.ts
  db-types.ts
  utils.ts

public/
  AM_SCREEN_REQUIREMENTS.md
  DATA_SCHEMA.md
  images/

scripts/
  create-database.ts
  create-tables.sql
  migrate-csv-to-db.ts
  test-phase2-api.ts
  verify-db-state.ts
```

---

## Frontend Architecture

## Main Component

The main user interface is implemented in:

- `components/brand-violation-manager.tsx`

This component is still responsible for:
- filter state
- table rendering
- KPI calculations
- AM modal behavior
- reseller view behavior
- note modal behavior
- keyword modal behavior
- PDF export

### Important Frontend State Areas

- `amData`: main AM dataset for the table and views
- `violations`: legacy comparison dataset
- `amCaseData`: persisted case documentation and note data
- `userSelections`: persisted user classification choices
- `testBuyStatus`: current enforcement status map used by the UI
- `keywords`: org-specific keyword sets loaded from the API
- modal state for AM detail, notes, keywords, upload, and enforcement flows

### Current Data Loading Pattern

On initial load, the component fetches:
- `/api/violations`
- `/api/legacy-violations`
- `/api/case-data`
- `/api/user-selections`
- `/api/enforcement`

Keyword data is loaded only when the keyword modal opens.

### Performance Hardening

The AM violations bootstrap is now split into:

- a **lightweight list payload** from `/api/violations`
- a **full detail payload** from `/api/violations/[suspect_product_code]`

The main table uses the lighter payload.
The AM detail modal and PDF generation flow hydrate full record details on demand.

This reduces the amount of heavy text and image data shipped on first load.

---

## Backend Architecture

## DB Layer

Database access is centralized in:

- `lib/db.ts`

Responsibilities:
- load credentials from GCP Secret Manager
- support `DATABASE_URL` override for local use
- create and cache a singleton `pg` pool
- fall back to Cloud SQL connector mode when needed
- expose a shared `query()` helper

### Secret / Connection Behavior

The DB layer supports:
- direct connection settings from the secret payload
- URL-based connection strings
- Cloud SQL connector-style connection strings
- optional database override via `DB_DATABASE_NAME`
- schema search path defaulting to `i2oretail_dev, public`

### API Helpers

- `lib/api-utils.ts`: request parsing, string normalization, JSON error responses
- `lib/api-mappers.ts`: normalize DB rows into API response shapes expected by the UI
- `lib/db-types.ts`: shared DB record and API data interfaces

---

## Data Model

The current database uses 8 primary tables.

| Table | Purpose |
|------|---------|
| `am_violations` | main AM violation dataset |
| `legacy_violations` | legacy violation/master comparison dataset |
| `keywords` | keyword sets by org and platform |
| `case_data` | persisted case workflow state per suspect product |
| `user_selections` | persisted user selections per suspect product |
| `note_history` | saved note versions |
| `brand_violation_enforcement_queue` | enforcement submissions and status |
| `product_status_history` | weekly status snapshots |

### `am_violations`

This is the main operational dataset and includes:
- suspect listing fields
- master listing fields
- product grouping and violation typing
- platform and region
- reseller information
- lost sales data
- product status metadata

### `case_data`

Stores current working case state per suspect product:
- case status
- case ID
- infringement types
- trademark number
- complaint verbiage
- current note
- selected violation types
- master product URL

### `note_history`

Stores saved note versions for a suspect product over time.

### `brand_violation_enforcement_queue`

Tracks reseller submissions for enforcement review with statuses:
- `pending`
- `in_progress`
- `completed`
- `cancelled`

---

## API Surface

### Violations

- `GET /api/violations`
  - returns lightweight AM rows for the main screen
- `GET /api/violations/[suspect_product_code]`
  - returns full AM detail for one suspect product
- `GET /api/legacy-violations`
  - returns legacy comparison rows

### Case Data

- `GET /api/case-data`
  - returns a keyed map of saved case data
- `PUT /api/case-data/[suspect_product_code]`
  - upserts one case record

### User Selections

- `GET /api/user-selections`
  - returns a keyed map of persisted selections
- `PUT /api/user-selections`
  - bulk upsert
- `PUT /api/user-selections/[suspect_product_code]`
  - single-record upsert

### Notes

- `GET /api/notes?code=...`
  - returns note history entries
- `POST /api/notes`
  - appends a saved note version

### Keywords

- `GET /api/keywords?org_name=...`
  - returns keywords by org
- `POST /api/keywords`
  - inserts a keyword
- `DELETE /api/keywords`
  - removes a keyword

### Enforcement

- `GET /api/enforcement`
  - returns the latest enforcement row per suspect product
- `POST /api/enforcement`
  - submits or refreshes an enforcement request
- `PATCH /api/enforcement/[id]`
  - updates enforcement status

---

## Important User Flows

## 1. Initial Dashboard Load

1. Main page renders `BrandViolationManager`
2. UI requests bootstrap APIs
3. Lightweight AM rows populate the main table
4. case data, notes preview, selections, and enforcement status merge into the UI

## 2. Open AM Detail Modal

1. User clicks the eye icon
2. The lightweight AM record opens immediately
3. If full detail is not loaded yet, the client requests `/api/violations/[suspect_product_code]`
4. Full fields hydrate into the selected record for richer comparison and PDF support

## 3. Save Case Data

Case data persists through:
- modal next
- modal previous
- modal close
- debounced inline updates where still applicable

Target endpoint:
- `PUT /api/case-data/[suspect_product_code]`

## 4. Save Notes

When saving a note:
1. the current note is persisted into `case_data.case_notes`
2. the saved note is appended into `note_history`

This supports both:
- current note display
- saved note history review

## 5. Keyword Management

When the keyword modal opens:
1. the current org’s keywords are loaded from the API
2. add/remove actions persist through keyword API routes
3. refresh now reflects DB state instead of losing edits

## 6. Send for Enforcement

1. user clicks `Send for Enforcement`
2. reseller options are shown individually, even if stored as a comma-separated source blob
3. selected reseller is posted to `/api/enforcement`
4. UI status badge updates from persisted enforcement state

---

## Reseller Handling

Reseller names are not always cleanly stored as single values in source data.

The frontend uses a suffix-aware parser that:
- splits comma-separated reseller blobs
- preserves suffixes like `LLC`, `Inc`, `Corp`, and `Ltd`
- supports both reseller view grouping and enforcement-modal selection

This is important because raw reseller strings may contain multiple seller names in one source field.

---

## PDF Generation

PDF generation still happens client-side in `brand-violation-manager.tsx`.

Before generating:
- the current modal state is synced into case data
- selected AM rows are hydrated with full details if necessary

The export compares:
- suspect and master title
- brand
- category
- rating and review count
- images
- descriptions
- A+ content
- bullet points
- case metadata and notes

Current limit:
- 50 selected records per export

---

## Known Constraints

## Development Performance

Local development is slower than production because:
- the app still contains a very large client component
- Next.js dev compilation is expensive on Windows/OneDrive
- API routes compile on first request

For realistic performance checks, prefer:

```bash
pnpm build
pnpm start
```

## Windows / Turbopack Issue

There is an environment-specific Windows privilege problem where Turbopack can fail while creating symlinks for `pg`.

Observed symptom:
- `os error 1314`
- build or dev failure tied to Turbopack symlink creation

Webpack-based dev has been the safer local workaround in this environment.

## Lockfile Caveat

If network access is blocked, `pnpm-lock.yaml` may not be refreshable even when `package.json` changes are correct.

---

## Operational Notes

- The system now depends on database availability for all core workflows
- Secret Manager or local `DATABASE_URL` must be configured correctly
- The application tables live in the `i2oretail_dev` schema of the configured PostgreSQL database
- The CSV bootstrap files in `public/` have been retired

---

## Suggested Next Maintenance Areas

- break `brand-violation-manager.tsx` into smaller feature modules
- move more filtering and pagination server-side
- add API-level tests for the new detail hydration path
- remove or reduce noisy `[v0]` console logging
- add user-visible save/error toasts for long-running API actions

---

## Related Documents

- `CLAUDE.md`
- `docs/MIGRATION_PLAN.md`
- `docs/UAT_Brand_Violation_Manager.md`
- `public/AM_SCREEN_REQUIREMENTS.md`
- `public/DATA_SCHEMA.md`
