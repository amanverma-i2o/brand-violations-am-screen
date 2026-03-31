# Amazon (AM) Brand Violation Management Screen
## Product Requirements Document

**Version:** 1.0  
**Last Updated:** 2026-03-26  
**Screen Name:** Brand Violation AM Screen

---

## 1. Overview

The AM screen is an internal brand protection tool used by the enforcement/review team to detect, monitor, track, and act on brand violations found on Amazon (and Walmart) marketplaces. It ingests violation data from a structured CSV file and provides a full workflow — from identifying violations to filing brand registry cases and initiating test buys.

---

## 2. Goals

1. Give the review team a single place to see all active brand violations across all client brands.
2. Enable filtering and searching across thousands of violation listings efficiently.
3. Track the lifecycle of each violation from detection through to case resolution.
4. Support enforcement decisions at both the product level and the reseller level.
5. Generate evidence PDFs for Amazon Brand Registry case filing.
6. Manage detection keywords per organization per marketplace.

---

## 3. User Roles

| Role | Description |
|---|---|
| Review Team Member | Views violations, sets case status, adds notes, initiates test buy |
| Brand Manager | Monitors KPIs, tracks case outcomes, filters by brand |
| Enforcement Lead | Takes enforcement actions on resellers (Send Notice, C&D) |

---

## 4. Data Source

- **Format:** CSV file loaded from `/public/New_AM_Data.csv`
- **Parsing library:** PapaParse
- **Refresh:** On page load (no real-time streaming)
- **Full schema:** Refer to `DATA_SCHEMA.md`

---

## 5. Key Functional Areas

### 5.1 Top Bar & Navigation
- **Organization dropdown** — filter all data to a single client brand (e.g. Gold Bond, Edgewell)
- **Marketplace filter** — filter by platform (Amazon US, Amazon CA, Walmart US etc.)
- **Keywords button** — opens the Keyword Management full-screen modal
- **Product View / Reseller View toggle** — switch between the two table views

---

### 5.2 KPI Summary Cards (Top Row)

These metric cards always reflect the **full dataset** for the selected org (not affected by table filters):

| KPI Card | What It Shows |
|---|---|
| Total Active Violations | Total count of violation listings |
| Estimated Monthly Revenue at Risk | Sum of `lost sales` across all violations |
| Associated Products | Count of unique master product codes (`product_code`) |
| IP Products | Count of listings with IP-related violation types |
| 1P Products | Count of first-party seller violations |
| Others | Count of violations not categorised as IP or 1P |

---

### 5.3 Infringement Type KPI Row

A secondary row of count cards breaking down violations by type:

| Card | Violation Type Matched |
|---|---|
| Multipack | `violation_type` contains `Multipack` |
| Duplicate | `violation_type` contains `Duplicate` |
| Image | `violation_type` contains `Image` |
| Trademark | `violation_type` contains `Trademark` |
| Bundle | `violation_type` contains `Bundle` |
| Copyright | `violation_type` contains `Copyright` |
| Patent | `violation_type` contains `Patent` |

Clicking a card filters the table to show only that violation type.

---

### 5.4 Brand Registry KPI Row

Tracks the status of Amazon Brand Registry cases filed against violations:

| KPI | Description |
|---|---|
| Cases Filed | All rows where a case status has been set |
| Retracked | Cases currently under review |
| Accepted | Cases where status = `Accepted` or `Partially Accepted` |
| Rejected | Cases where status = `Rejected` |
| Closed | Cases where status = `Closed` |
| Missing Case ID | Cases with a status set but no Case ID entered |

Clicking any KPI card filters the table to show the corresponding subset.

---

### 5.5 Product View (Table)

The primary view. One row per violation listing. Columns:

| Column | Source Field | Description |
|---|---|---|
| Suspect Details | `suspect_title`, `suspect_all_images`, `platform` | Product thumbnail + title + platform icon |
| Violation Type | `violation_type` | Coloured badge(s) |
| Infringement Type | Derived from `violation_type` | Secondary classification |
| Brand Registry Case ID | User-entered | Text input for case ID |
| Note | User-entered | Opens note modal |
| Recommended Action | Static | "Test Buy" button |
| Test Buy Status | User-set | Badge: Pending / Ordered / Received / Completed |
| Verbiage | Derived | Auto-generated complaint text for case filing |

**Table filters available:**
- Search by ASIN or product title
- Violation type multi-select
- Infringement type select
- Seller name filter
- Product group (`master_type`) select
- Case status select

**Row actions:**
- Click row → opens Product Detail side panel
- Select checkbox → add to PDF export batch (max 50)

---

### 5.6 Product Detail Side Panel

Opens when a row is clicked. Shows a **side-by-side comparison** between the suspect listing and the brand's master product:

| Section | Fields Shown |
|---|---|
| Images | `suspect_all_images` vs `master_all_images` (carousel) |
| Title | `suspect_title` vs `master_title` |
| Brand | `suspect_brand` vs `master_brand` |
| Rating & Reviews | `suspect_rating` + `suspect_review_count` vs master equivalents |
| Category | `suspect_category` vs `master_category` |
| Description | `suspect_description` vs `master_description` |
| Bullet Points | `suspect_bullet_points` vs `master_bullet_points` |
| A+ Content | `suspect_a_plus` vs `master_a_plus` |
| Buy Box Winner | `suspect_reseller_name` |

**Actions in side panel:**
- Set **Violation Type(s)** (Multipack, Duplicate, Image, Bundle)
- Set **Infringement Type** (Trademark + Trademark number, Copyright, Patent)
- Set **Brand Registry Case Status** (Retracked, Accepted, Rejected, Closed)
- Enter **Brand Registry Case ID**
- Add/view **Notes** with history
- Trigger **PDF generation** for selected rows

---

### 5.7 Note Management Modal

- Triggered from the Note column in the table or the side panel
- Allows the user to type and save a free-text note per violation listing
- Maintains a **history** of all previous notes with timestamps
- Notes are stored in client-side state (session only, not persisted to DB)

---

### 5.8 PDF Export

- User selects up to **50 rows** via checkboxes
- Clicking "Download PDF" generates an A4 PDF per selected record
- Each PDF page contains:
  - Violation header (org name, platform, detection period)
  - Side-by-side comparison table (suspect vs master)
  - Product images (suspect + master)
  - Violation type, infringement type, case ID
  - Auto-generated complaint verbiage
  - Buy box winner / reseller name
- Uses `jsPDF` library
- Images are cross-origin loaded and rendered to canvas before embedding

---

### 5.9 Reseller View (Table)

An alternative view grouping violations by **reseller** rather than by product.

Each reseller row shows:
- Reseller name
- Total violation listing count
- Enforcement priority badge (HIGH / MEDIUM / LOW — based on listing count)
- Action status (Not Started / In Progress / Resolved / Rejected)

Clicking a reseller row **expands** to show:

**Column 1 — Reseller Overview:**
- Store link
- First detected date
- Total violation listings
- Enforcement priority

**Column 1 (continued) — Violation Listings:**
- Scrollable list of all products this reseller is selling in violation

**Column 2 — Violation Type Breakdown:**
- Count + percentage per violation type for this reseller

**Column 3 — Enforcement Action Panel:**
- Select enforcement method: **Send Notice** or **Cease & Desist (C&D)**
- Related Case IDs field
- **Submit Enforcement Action** button
- Secondary actions: **Monitor** or **Ignore**

**Reseller View Filters:**
- Enforcement priority (HIGH / MEDIUM / LOW)
- Action status (Not Started / In Progress / Resolved / Rejected)

---

### 5.10 Test Buy Flow

Triggered from the "Test Buy" button in the Recommended Action column.

**Modal flow:**
1. Shows product summary (title, platform, master ASIN)
2. Lists all resellers selling this product (from the same `product_code` in the dataset)
3. User selects the specific reseller to purchase from
4. On confirmation → sets Test Buy Status to **Pending**

**Status progression:**
`Pending` → `Ordered` → `Received` → `Completed`

Status is shown as a coloured badge in the Test Buy Status column.

---

### 5.11 Keyword Management (Full-Screen Modal)

Accessible via the "Keywords" button in the top bar.

- Full-screen modal (covers entire viewport)
- Left sidebar: marketplace tabs (**Amazon US**, **Walmart US**) with keyword counts
- Right panel:
  - Live search bar to filter keywords
  - Add new keyword input
  - Scrollable 2-column grid of all keywords (one per row, truncated with hover tooltip)
  - Row number, keyword text, delete button (on hover)
- Keywords loaded from separate CSV files per marketplace (`/keywords_amazon.csv`, `/keywords_walmart.csv`)
- Filtered by `org_name` to show only keywords for the selected organisation

---

## 6. Filtering & State Management

All filters are applied client-side in memory. Filter state is persisted to `localStorage` so selections survive a page refresh.

| Filter | Affects |
|---|---|
| Org (brand) select | All KPIs, both table views, keywords |
| Marketplace select | Table rows, KPIs |
| Violation type | Table rows only |
| Infringement type | Table rows only |
| Seller name | Table rows only |
| Master type (product group) | Table rows only |
| Case status | Table rows only |
| KPI card click | Table rows (overrides other filters) |

---

## 7. Out of Scope (Current Version)

The following are **not** implemented and should not be expected:

- Real-time data sync or API-based data loading
- User authentication / role-based access control
- Persisting notes, case IDs, or test buy status to a database
- Automated enforcement action submission
- Email / notification sending
- Bulk status updates across multiple rows

---

## 8. Known Gaps / Future Enhancements

| Gap | Priority | Notes |
|---|---|---|
| Notes not persisted to DB | High | Currently session-only; lost on refresh |
| Case IDs not persisted to DB | High | Currently session-only |
| Test Buy status not persisted | High | Currently session-only |
| No user attribution on actions | Medium | No login/auth system yet |
| Keyword edits not saved | Medium | Reloads from CSV on every open |
| No bulk action on table rows | Medium | Can only PDF-export in bulk, no bulk status set |
| Reseller enforcement not connected | Medium | Submit button has no backend action |
| No date range filter | Low | Currently no filtering by detection period |
