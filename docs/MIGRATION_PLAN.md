# Plan: Migrate CSV to Postgres + UI Changes

## Context

The Brand Violation AM Screen currently loads all data from CSV files in `/public/` via PapaParse and persists user state in localStorage. This is a client-only architecture with no backend. We need to:

1. **Migrate all CSV data to Postgres** (into the existing `i2oretail_dev` schema) and create API routes for all data operations
2. **Rename "Test Buy" to "Send for Enforcement"** and persist enforcement submissions to a new DB table
3. **Remove Brand Registry Case Status & Case ID columns** from the table view while keeping KPI cards

DB credentials come from GCP Secret Manager.

---

## Phase 1: Infrastructure

### Step 1 - Install dependencies
```bash
pnpm add pg @google-cloud/secret-manager
pnpm add -D @types/pg
```

### Step 2 - Create `lib/db.ts` (DB connection layer)
- Singleton `Pool` pattern via `getPool()`
- Fetches credentials from GCP Secret Manager
- Fallback: if `DATABASE_URL` env var is set, use it directly for local dev
- Pool config: `max: 10`, `idleTimeoutMillis: 30000`, `connectionTimeoutMillis: 5000`
- Export `query(text, params)` helper

### Step 3 - Create `lib/db-types.ts`
TypeScript interfaces matching all DB tables and mirroring the key frontend types used by `components/brand-violation-manager.tsx`.

### Step 4 - Create `scripts/create-tables.sql`

**8 tables:**

| Table | Purpose | Key Columns |
|-------|---------|-------------|
| `am_violations` | Primary violation data (replaces `New_AM_Data.csv`) | `id SERIAL PK`, all AM CSV columns plus `product_status`, `product_status_date`, `created_at`, `updated_at`. Indexes on `org_name`, `suspect_product_code`, `product_code`, `(platform, region)` |
| `legacy_violations` | Legacy data (replaces `BrandViolation_v2.csv`) | `id SERIAL PK`, `org_name`, `suspect_product_code`, suspect fields, and master 1-5 fields |
| `keywords` | Combined Amazon + Walmart keywords | `id SERIAL PK`, `keyword`, `client_name`, `org_id`, `org_name`, `number_of_pages`, `region`, `platform`, `period`. Index on `(org_name, platform)` |
| `case_data` | Case management (replaces `amCaseData` state) | `suspect_product_code UNIQUE`, `case_status`, `case_id`, `infringement_types`, `trademark_number`, `complaint_verbiage`, `case_notes`, `status`, `violation_types`, `master_product_url` |
| `user_selections` | User selections (replaces localStorage) | `suspect_product_code UNIQUE`, `violation_types`, `wrong_master`, `master_rank`, `action_taken`, `custom_master_url`, `partial_match` |
| `note_history` | Note history | `suspect_product_code`, `note`, `"user"`, `created_at` |
| `brand_violation_enforcement_queue` | New enforcement workflow queue | `suspect_product_code`, `reseller_name`, `platform`, `region`, `product_code`, `status DEFAULT 'pending'`, `submitted_by`, `submitted_at`, `UNIQUE(suspect_product_code, reseller_name)` |
| `product_status_history` | Weekly status snapshots | `suspect_product_code`, `status`, `observed_date`, `created_at` |

**Design note:** `master_type` is stored as the raw CSV value. `mapProductGroup()` normalization stays in the client layer.

### Step 5 - Create `scripts/migrate-csv-to-db.ts`
One-time migration script:
1. Fetch DB creds from GCP Secret Manager using the same pattern as `lib/db.ts`
2. Run `create-tables.sql` with `IF NOT EXISTS` guards
3. Parse `public/New_AM_Data.csv`, apply column aliasing, and batch insert into `am_violations`
4. Parse `public/BrandViolation_v2.csv` and insert into `legacy_violations`
5. Parse `public/keywords_amazon.csv` and insert into `keywords` with `platform='Amazon'`
6. Parse `public/keywords_walmart.csv` and insert into `keywords` with `platform='Walmart'`
7. Seed `product_status_history` with `status='Active'`, `observed_date='2026-03-30'` for each `am_violations` row
8. Print row count summaries

Add scripts to `package.json`:
```json
"db:migrate": "tsx scripts/migrate-csv-to-db.ts"
```

---

## Phase 2: API Routes

Create `app/api/` route handlers using `query()` from `@/lib/db`.

| Endpoint | Method | Purpose | SQL Pattern |
|----------|--------|---------|-------------|
| `/api/violations` | GET | Fetch all AM violations | `SELECT * FROM am_violations ORDER BY id` and map `lost_sales` to `"lost sales"` |
| `/api/legacy-violations` | GET | Fetch legacy violations | `SELECT * FROM legacy_violations ORDER BY id` |
| `/api/keywords?org_name=X` | GET | Fetch keywords by org | `SELECT keyword, platform FROM keywords WHERE LOWER(org_name) = LOWER($1)` |
| `/api/case-data` | GET | Load all case data | `SELECT * FROM case_data` and return a `Record<string, CaseData>` keyed by `suspect_product_code` |
| `/api/case-data/[suspect_product_code]` | PUT | Upsert single case | `INSERT ... ON CONFLICT (suspect_product_code) DO UPDATE SET ...` |
| `/api/user-selections` | GET | Load all selections | `SELECT * FROM user_selections` and return a `Record<string, UserSelection>` |
| `/api/user-selections` | PUT | Bulk upsert selections | Batch upsert in a transaction |
| `/api/user-selections/[suspect_product_code]` | PUT | Upsert single selection | `INSERT ... ON CONFLICT DO UPDATE` |
| `/api/notes?code=X` | GET | Note history for product | `SELECT note, created_at, "user" FROM note_history WHERE suspect_product_code = $1` |
| `/api/notes` | POST | Add a note history entry | `INSERT INTO note_history ...` |
| `/api/enforcement` | GET | Load enforcement queue | `SELECT * FROM brand_violation_enforcement_queue` and return a keyed map |
| `/api/enforcement` | POST | Submit for enforcement | `INSERT INTO brand_violation_enforcement_queue ... ON CONFLICT DO UPDATE SET status='pending'` |
| `/api/enforcement/[id]` | PATCH | Update enforcement status | `UPDATE brand_violation_enforcement_queue SET status=$1 WHERE id=$2` |

**File structure:**
```text
app/api/
  violations/route.ts
  legacy-violations/route.ts
  keywords/route.ts
  case-data/route.ts
  case-data/[suspect_product_code]/route.ts
  user-selections/route.ts
  user-selections/[suspect_product_code]/route.ts
  notes/route.ts
  enforcement/route.ts
  enforcement/[id]/route.ts
```

---

## Phase 3: Component Migration

All changes are in `components/brand-violation-manager.tsx`.

### Step 6 - Replace CSV loading with API calls
- Remove the CSV bootstrap effect
- Remove the `papaparse` import
- Replace bootstrap with API requests for:
  - `/api/violations`
  - `/api/legacy-violations`
  - `/api/case-data`
  - `/api/user-selections`
  - `/api/enforcement`

Column aliasing is no longer needed in the component because the API returns the expected field names. `mapProductGroup()` still runs client-side.

### Step 7 - Replace localStorage with API persistence
- Remove localStorage read/write behavior
- Add debounced `PUT /api/user-selections` on `userSelections` changes

### Step 8 - Replace keyword CSV loading with API calls
- Remove the custom CSV parser
- Load keywords with `fetch('/api/keywords?org_name=...')` when the keyword modal opens

### Step 9 - Wire case data persistence to the API
- Add `PUT /api/case-data/:code` calls on:
  - modal next
  - modal previous
  - modal close
  - inline table changes
- Debounce inline table saves

### Step 10 - Wire note history to the API
- Replace in-memory note history with `GET /api/notes` and `POST /api/notes`
- Persist the current note in `case_data`
- Persist saved note versions in `note_history`

---

## Phase 4: UI Changes

### Step 11 - Remove Brand Registry Case Status & Case ID from the table

**Remove table headers:**
```html
<!-- DELETE -->
<th>Brand Registry Case Status</th>
<th>Brand Registry Case ID</th>
```

**Remove table cells:**
- Delete the Case Status `<Select>` column from the table
- Delete the Case ID `<Input>` column from the table

**Keep:**
- `amCaseData` state for KPI cards
- `selectedCaseStatusFilter` and `handleCaseStatusKPIClick`
- Case Status and Case ID editing inside the AM Detail Modal if still present there

### Step 12 - Rename "Test Buy" to "Send for Enforcement"

**State renames:**
- `testBuyStatus` to `enforcementStatus`
- `isTestBuyModalOpen` to `isEnforcementModalOpen`
- `selectedTestBuyProduct` to `selectedEnforcementProduct`
- `selectedTestBuyProductCode` to `selectedEnforcementProductCode`
- `selectedTestBuyReseller` to `selectedEnforcementReseller`

**UI text updates:**
- `"Test Buy Status"` to `"Enforcement Status"`
- `"Test Buy"` to `"Send for Enforcement"`
- `"Test Buy unavailable..."` to `"Enforcement unavailable..."`

**Modal updates:**
- Title: `"Initiate Test Buy"` to `"Send for Enforcement"`
- Description: `"Select the reseller you want to purchase from for verification"` to `"Select the reseller to submit for enforcement action"`
- Update the info note for enforcement language
- Confirm button: `"Confirm Test Buy"` to `"Send for Enforcement"`
- Confirm handler uses `POST /api/enforcement`

**Status badge updates:**
- Replace `pending/ordered/received/completed` with `pending/in_progress/completed/cancelled`

---

## Phase 5: Cleanup

### Step 13 - Performance Hardening
- Split the AM bootstrap into a lightweight list endpoint for the main table and a detail endpoint for the AM detail modal
- Add server-side pagination and filter parameters for the AM list API
- Keep case data, user selections, and enforcement bootstrap calls, but defer heavyweight text and image fields until the user opens a record
- Add targeted DB indexes for the final query shapes used by the list endpoint
- Validate performance in production mode with `pnpm build && pnpm start`, especially on Windows and OneDrive workspaces

### Step 14 - Remove PapaParse dependency
```bash
pnpm remove papaparse @types/papaparse
```

Keep CSV parsing only where still required for one-time migration tooling.

### Step 15 - Remove CSV files from `/public/`
Delete:
- `New_AM_Data.csv`
- `BrandViolation_v2.csv`
- `keywords_amazon.csv`
- `keywords_walmart.csv`

Keep images, docs, and other assets.

### Step 16 - Update `CLAUDE.md`
Reflect the new architecture: Postgres backend, API routes, no CSV bootstrap dependency, and the final data flow.

---

## What Stays Unchanged
- All `useMemo` filtering logic such as `filteredAmData`, `filteredAmDataForTable`, and `resellerGroupedData`
- `mapProductGroup()`, `parseResellerNames()`, `normalizeViolationType()`, and `parseViolationTypes()`
- KPI cards section
- PDF generation logic
- AM Detail Modal except for the enforcement rename
- Shadcn/ui components

---

## Verification

1. **DB setup:** Run the migration script and verify row counts match the source CSVs
2. **API routes:** Test each endpoint before wiring it into the component
3. **Data loading:** Verify the table renders the same data as before
4. **Filtering:** Test org, marketplace, violation type, and date range filters
5. **KPI cards:** Verify counts and click-to-filter behavior
6. **Case data:** Edit case status or case ID in the detail modal, refresh, and verify persistence
7. **User selections:** Make selections, refresh, and verify persistence
8. **Notes:** Save notes, refresh, and verify both current note and history behavior
9. **Enforcement:** Send for enforcement, verify the DB row, and verify the badge
10. **Table columns:** Confirm Brand Registry Case Status and Case ID columns are removed
11. **Build:** Run `pnpm build` to verify no TypeScript or build errors
