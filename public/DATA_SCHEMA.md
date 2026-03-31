# Brand Violation Report — Data Schema

**File format:** CSV (comma-separated values, UTF-8 encoded)
**Last updated:** 2026-03-18
**Total columns required:** 30

---

## SECTION 1 — Required Columns

These columns are mandatory. Missing or blank values will cause the row to be excluded or break UI features.

| # | Column Name (exact) | Format / Accepted Values | Where Used in UI |
|---|---|---|---|
| 1 | `org_name` | Text — e.g. `Gold Bond`, `MAYBELLINE` | Organization dropdown, KPIs, all filtering |
| 2 | `platform` | `Amazon` or `Walmart` (exact, case-sensitive) | Marketplace filter, URL generation |
| 3 | `suspect_product_code` | ASIN or Walmart Item ID — e.g. `B01IAEYQFC` | Primary row key, table, URL, case tracking, test buy |
| 4 | `product_code` | ASIN or Walmart Item ID — e.g. `B00OW9OTMK` | Master product link, filtering, PDF |
| 5 | `suspect_title` | Free text | Table row, search, detail modal, PDF |
| 6 | `suspect_reseller_name` | Seller name — e.g. `Amazon.com` | Reseller View grouping, filter, PDF |
| 7 | `violation_type` | Pipe-separated — e.g. `Multipack/Duplicate` | Violation badges, KPI counts, filter |
| 8 | `lost sales` | Number only — e.g. `1500` (no `$`, note the space in column name) | Revenue at risk KPI |
| 9 | `master_type` | Text — e.g. `Hair Care`, `Skin Care` | Product group filter dropdown |
| 10 | `pc_category` | Text — e.g. `Personal Care` | Category filter dropdown |
| 11 | `pc_brand` | Text — e.g. `Gold Bond` | Brand filter dropdown |

---

## SECTION 2 — Suspect Product Detail Columns (Required for detail view + PDF)

These columns populate the **suspect/violating** side of the comparison panel and the PDF report. All must be present in the file.

| # | Column Name (exact) | Format | Where Used in UI |
|---|---|---|---|
| 1 | `suspect_all_images` | Comma-separated image URLs | Product image in table row, detail modal, PDF |
| 2 | `suspect_brand` | Text — e.g. `Gold Bond` | Detail modal, PDF |
| 3 | `suspect_rating` | Decimal — e.g. `4.5` | Table row, detail modal, PDF |
| 4 | `suspect_review_count` | Integer — e.g. `1204` | Table row, detail modal, PDF |
| 5 | `suspect_category` | Full category path | Detail modal, PDF |
| 6 | `suspect_description` | Free text | Detail modal, PDF |
| 7 | `suspect_bullet_points` | Free text | Detail modal, PDF |
| 8 | `suspect_a_plus` | Free text / `Yes` / `No` | Detail modal, PDF |

---

## SECTION 3 — Master Product Columns (Required for comparison view + PDF)

These columns populate the **brand-owned / master product** side of the comparison panel and PDF. Without these the comparison view will be completely blank — do NOT omit them.

| # | Column Name (exact) | Format | Where Used in UI |
|---|---|---|---|
| 1 | `master_title` | Free text — full official product title | Detail comparison panel, PDF, Test Buy modal |
| 2 | `master_brand` | Text — e.g. `Gold Bond` | Detail comparison panel, PDF |
| 3 | `master_all_images` | Comma-separated image URLs | Detail comparison images, PDF |
| 4 | `master_rating` | Decimal — e.g. `4.5` | Detail comparison panel, PDF |
| 5 | `master_review_count` | Integer | Detail comparison panel, PDF |
| 6 | `master_category` | Full category path | Detail comparison panel, PDF |
| 7 | `master_description` | Free text | Detail comparison panel, PDF |
| 8 | `master_bullet_points` | Free text | Detail comparison panel, PDF |
| 9 | `master_a_plus` | Free text / `Yes` / `No` | Detail comparison panel, PDF |

---

## SECTION 4 — Reference Columns

| # | Column Name (exact) | Format | Where Used in UI |
|---|---|---|---|
| 1 | `region` | `US`, `CA`, `MX`, `UK` — defaults to `US` if blank | Marketplace filter |
| 2 | `period` | `YYYY-MM-DD` | Detection date reference |

---

## SECTION 5 — Columns NOT Required (do not include)

The following columns exist in previous data files but are **not used anywhere in the UI**. They can be omitted entirely.

| Column | Reason |
|---|---|
| `RT Team Status` | Not displayed or used in any UI component |
| `RT Team Member` | Not displayed or used in any UI component |
| `Comment` | Not displayed or used in any UI component |
| `Reseller URL` | Not used — product URLs are auto-generated from `suspect_product_code` + `platform` |
| `suspect_url` | Not used — URLs are auto-generated from `suspect_product_code` + `platform` |
| `org_id` | Not used — org is identified by `org_name` only |

---

## SECTION 6 — Violation Type Accepted Values

The `violation_type` column must use `/` as a separator for multiple types.

| Value | Description |
|---|---|
| `Multipack` | Unauthorized multi-unit bundling |
| `Duplicate` | Duplicate listing of an existing product |
| `Image` | Unauthorized use of brand images |
| `Trademark` | Unauthorized use of brand trademark |
| `Bundle` | Unauthorized product bundle |

Example: `Multipack/Image` or `Duplicate`

---

## SECTION 7 — Rules for Data Team

1. Column names are **case-sensitive** — use exact names as listed (e.g. `lost sales` has a space, not underscore)
2. `org_name` must **exactly match** the organization name in the system — any mismatch will exclude the row
3. `platform` must be exactly `Amazon` or `Walmart` — no abbreviations or variations
4. `violation_type` must use `/` as separator — e.g. `Multipack/Duplicate`
5. `lost sales` column name contains a **space** — not `lost_sales`
6. `suspect_product_code` must be unique per row — it is the primary identifier
7. Numeric fields (`suspect_rating`, `suspect_review_count`, `lost sales`) must contain numbers only — no `$`, commas, or text
8. Image columns must contain direct URLs ending in `.jpg` or `.png`
9. Leave optional columns blank rather than filling with `N/A`, `null`, or `0`

---

## SECTION 8 — Full Column Header (copy-paste ready)

Use this exact header row in your CSV file:

```
org_name,platform,region,period,suspect_product_code,product_code,suspect_title,suspect_reseller_name,violation_type,lost sales,master_type,pc_category,pc_brand,suspect_all_images,suspect_brand,suspect_rating,suspect_review_count,suspect_category,suspect_description,suspect_bullet_points,suspect_a_plus,master_title,master_brand,master_all_images,master_rating,master_review_count,master_category,master_description,master_bullet_points,master_a_plus
```

**Full row example:**
```
Gold Bond,Amazon,US,2026-03-17,B01IAEYQFC,B00OW9OTMK,Gold Bond Eczema Relief 3-Pack,SomeSeller LLC,Multipack,1500,Skin Care,Personal Care,Gold Bond,https://image.url/suspect.jpg,Gold Bond,3.8,420,Health > Skin Care,Pack of 3 unauthorized bundle...,Key Feature 1|Key Feature 2,No,Gold Bond Ultimate Eczema Relief,Gold Bond,https://image.url/master.jpg,4.6,8200,Health > Skin Care,Official product description...,Official bullet point 1|Official bullet point 2,Yes
```
