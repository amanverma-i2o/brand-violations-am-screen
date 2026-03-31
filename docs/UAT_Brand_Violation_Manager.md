# User Acceptance Testing (UAT) Document
## Brand Violation Manager / Enforcement Dashboard

---

## 1. UAT OVERVIEW

### 1.1 Scope
This UAT covers the end-to-end functionality of the Brand Violation Manager dashboard, including:
- Dashboard KPI displays and calculations
- Interactive filtering via KPI cards (Product Groups, Case Status, Violation Types, Infringement Types)
- Organization and marketplace filtering
- Date range filtering
- Violation data table with sorting, pagination, and search
- Violation detail view (modal) with case management capabilities
- Case status updates and infringement type classification
- Brand Registry case ID management
- Data export functionality (CSV)
- Real-time KPI updates based on user actions
- Responsive layout and UI consistency

### 1.2 Out of Scope
- Backend API performance testing (load/stress testing)
- Security penetration testing
- Browser compatibility testing across all versions
- Mobile app testing (if applicable)
- Integration with external Brand Registry systems (API-level testing)
- Database-level data validation

### 1.3 UAT Roles
- **Brand Manager**: Primary user who monitors violations, classifies them, and manages enforcement cases
- **Enforcement Specialist**: User who creates and updates Brand Registry cases
- **Admin**: User with full access to all organizations and data export capabilities

### 1.4 Entry Criteria
- Application deployed to UAT environment
- Test data loaded (minimum 100 violation records with diverse attributes)
- All user accounts provisioned with appropriate roles
- Latest build version documented
- Known defects logged and P0 bugs resolved

### 1.5 Exit Criteria
- All critical test cases (P0) passed
- 95% of high-priority test cases (P1) passed
- No P0 or P1 bugs open
- Data integrity verified across all workflows
- UAT sign-off obtained from all stakeholders

---

## 2. TEST ENVIRONMENT DETAILS

| Item | Details |
|------|---------|
| Environment URL | https://uat.brandviolation.app |
| Build Version | v2.5.0-UAT |
| Test Data Set | UAT_Dataset_2024_Q1 (150 records) |
| Test Period | February 5-12, 2025 |
| Browser | Chrome 120+, Firefox 120+, Safari 17+ |

---

## 3. TEST CASES

### SECTION A: DASHBOARD & KPI VALIDATIONS

#### TC-001: Verify Total Active Violations KPI
**Priority**: P0  
**User Role**: Brand Manager  
**Preconditions**: User logged in, dashboard loaded  
**Test Data**: CSV with 78 active violations loaded

**Steps**:
1. Navigate to Brand Violation Manager dashboard
2. Observe the "Total Active Violations" KPI card (top-left)
3. Note the count displayed

**Expected Results**:
- KPI displays "78" as the total count
- Count matches the total number of rows in the violation table below
- Font size is readable (text-xl, bold)
- Card has white background with border

**Pass/Fail**: ☐ Pass ☐ Fail  
**Comments**: ___________________________________________

---

#### TC-002: Verify Estimated Monthly Revenue at Risk KPI Calculation
**Priority**: P0  
**User Role**: Brand Manager  
**Preconditions**: User logged in, test data contains violations with "lost sales" values

**Test Data**:
- Violation 1: Lost sales = $15,234.56
- Violation 2: Lost sales = $8,500.00
- Violation 3: Lost sales = $103,271.41
- Total Expected = $127,005.97

**Steps**:
1. Open Brand Violation Manager dashboard
2. Locate "Estimated Monthly Revenue at Risk ($)" KPI card
3. Verify the displayed amount

**Expected Results**:
- KPI displays "$127,005.97" (properly formatted with comma separators)
- Amount is in red color (text-red-600)
- Card has red border (border-red-300)
- Amount updates when filters are applied

**Pass/Fail**: ☐ Pass ☐ Fail  
**Comments**: ___________________________________________

---

#### TC-003: Verify Product Group KPI Counts (Assortment)
**Priority**: P0  
**User Role**: Brand Manager  
**Preconditions**: Test data contains violations across different product types

**Test Data**:
- Assortment violations: 62 records
- Expected revenue for Assortment: $43,175.51

**Steps**:
1. Navigate to dashboard
2. Locate the "Assortment" KPI card (3rd card in top row)
3. Verify count and revenue displayed

**Expected Results**:
- Count shows "62"
- Revenue shows "$43,175.51"
- Font size text-xl for count, text-xs for revenue
- Card has hover effect (shadow-md on hover)

**Pass/Fail**: ☐ Pass ☐ Fail  
**Comments**: ___________________________________________

---

#### TC-004: Verify Product Group KPI Counts (Assortment Variations, 1P Products, Others)
**Priority**: P1  
**User Role**: Brand Manager  
**Preconditions**: Test data loaded

**Test Data**:
- Assortment Variations: 0 records, $0
- 1P Products: 0 records, $0
- Others: 16 records, $83,830.46

**Steps**:
1. Navigate to dashboard
2. Review "Assortment Variations" card - verify count = 0, revenue = $0
3. Review "1P Products" card - verify count = 0, revenue = $0
4. Review "Others" card - verify count = 16, revenue = $83,830.46

**Expected Results**:
- All counts and revenue amounts display correctly
- Zero values display as "0" and "$0" (not blank)
- All cards are clickable and have consistent styling

**Pass/Fail**: ☐ Pass ☐ Fail  
**Comments**: ___________________________________________

---

#### TC-005: Verify Brand Registry KPI - Cases Filed
**Priority**: P0  
**User Role**: Enforcement Specialist  
**Preconditions**: Test data includes violations with case status assigned

**Test Data**:
- 15 violations have caseStatus = "Under Review"
- 5 violations have caseStatus = "Accepted"
- 3 violations have caseStatus = "Rejected"
- Expected Cases Filed = 23 (any status except "NA" or null)

**Steps**:
1. Open dashboard
2. Locate "Brand Registry KPIs" section (left panel, row 2)
3. Find "Cases Filed" card (blue background)
4. Verify the count

**Expected Results**:
- Count displays the correct number of cases with any status
- Card has bg-blue-50 with border-blue-200
- Count is in text-lg font, bold
- Card is clickable

**Pass/Fail**: ☐ Pass ☐ Fail  
**Comments**: ___________________________________________

---

#### TC-006: Verify Brand Registry KPI - Under Review
**Priority**: P0  
**User Role**: Enforcement Specialist  
**Preconditions**: Test data with "Under Review" and "Under Additional Review" statuses

**Test Data**:
- 10 violations: caseStatus = "Under Review"
- 5 violations: caseStatus = "Under Additional Review"
- Expected count = 15

**Steps**:
1. Navigate to dashboard
2. Locate "Under Review" card (yellow background)
3. Verify count

**Expected Results**:
- Count shows "15" (sum of both review statuses)
- Card has bg-yellow-50 with border-yellow-200
- Text color is yellow-900 for count

**Pass/Fail**: ☐ Pass ☐ Fail  
**Comments**: ___________________________________________

---

#### TC-007: Verify Brand Registry KPI - Accepted, Rejected, Closed
**Priority**: P1  
**User Role**: Enforcement Specialist  
**Preconditions**: Test data with various case statuses

**Test Data**:
- Accepted: 5, Partially Accepted: 2 → Expected = 7
- Rejected: 3 → Expected = 3
- Closed: 8 → Expected = 8

**Steps**:
1. Open dashboard
2. Verify "Accepted" card (green) shows "7"
3. Verify "Rejected" card (red) shows "3"
4. Verify "Closed" card (gray) shows "8"

**Expected Results**:
- All counts are accurate
- "Accepted" includes both "Accepted" and "Partially Accepted" statuses
- Color coding matches: green for accepted, red for rejected, gray for closed
- All cards have p-2 padding and consistent styling

**Pass/Fail**: ☐ Pass ☐ Fail  
**Comments**: ___________________________________________

---

#### TC-008: Verify Brand Registry KPI - Missing Case ID
**Priority**: P1  
**User Role**: Enforcement Specialist  
**Preconditions**: Test data includes cases with status but no case ID

**Test Data**:
- 4 violations have caseStatus = "Under Review" but caseId is null/empty
- 2 violations have caseStatus = "Accepted" but caseId is null/empty
- Expected count = 6

**Steps**:
1. Navigate to dashboard
2. Locate "Missing Case ID" card (orange background)
3. Verify count

**Expected Results**:
- Count shows "6"
- Card has bg-orange-50 with border-orange-200
- Only counts cases that have a status (not "NA") but missing caseId field

**Pass/Fail**: ☐ Pass ☐ Fail  
**Comments**: ___________________________________________

---

#### TC-009: Verify Violation Types Breakdown - Duplicate
**Priority**: P0  
**User Role**: Brand Manager  
**Preconditions**: Test data has violations with "Duplicate" in violation_type field

**Test Data**:
- 21 violations have "Duplicate" in violation_type
- Total revenue for Duplicate violations: $87,321.02

**Steps**:
1. Open dashboard
2. Locate "Violation Types" section in right panel
3. Find "Duplicate" card
4. Verify count and revenue

**Expected Results**:
- Count displays "21"
- Revenue displays "$87,321.02"
- Card has white background with border
- Card is clickable with hover effect

**Pass/Fail**: ☐ Pass ☐ Fail  
**Comments**: ___________________________________________

---

#### TC-010: Verify Violation Types Breakdown - Bundle, Image, Multipack
**Priority**: P1  
**User Role**: Brand Manager  
**Preconditions**: Test data with various violation types

**Test Data**:
- Bundle: 9 violations, $39,654.79
- Image: 3 violations, $0 (no revenue data)
- Multipack: 48 violations, $30.16

**Steps**:
1. Navigate to dashboard
2. Verify "Bundle" card shows count=9, revenue=$39,654.79
3. Verify "Image" card shows count=3, revenue=$0
4. Verify "Multipack" card shows count=48, revenue=$30.16

**Expected Results**:
- All counts and revenue amounts are accurate
- Multiple violation types per record are counted separately (e.g., "Duplicate, Bundle" counts in both)
- Cards have p-2 padding, text-lg for count
- Grid displays 4 columns on desktop

**Pass/Fail**: ☐ Pass ☐ Fail  
**Comments**: ___________________________________________

---

#### TC-011: Verify Infringement Types Breakdown - Trademark
**Priority**: P0  
**User Role**: Brand Manager  
**Preconditions**: Test data includes violations with "Trademark" in violation_type OR user-selected Trademark infringement

**Test Data**:
- 1 violation has "Trademark Violation" in violation_type CSV field
- Expected count = 1, revenue = $0

**Steps**:
1. Open dashboard
2. Locate "Infringement Types" section (below Violation Types)
3. Find "Trademark" card (purple background)
4. Verify count and revenue

**Expected Results**:
- Count shows "1"
- Revenue shows "$0"
- Card has bg-purple-50 with border-purple-200
- Auto-detected from CSV violation_type field containing "trademark" (case-insensitive)

**Pass/Fail**: ☐ Pass ☐ Fail  
**Comments**: ___________________________________________

---

#### TC-012: Verify Infringement Types Breakdown - Copyright and Patent
**Priority**: P1  
**User Role**: Brand Manager  
**Preconditions**: Test data with user-selected infringement types in case modal

**Test Data**:
- 5 violations manually tagged with "Copyright" infringement
- 2 violations manually tagged with "Patent" infringement

**Steps**:
1. Navigate to dashboard
2. Verify "Copyright" card (indigo) shows count based on user selections
3. Verify "Patent" card (cyan) shows count based on user selections
4. If no manual selections yet, both should show "0"

**Expected Results**:
- Counts reflect user-selected infringement types from case detail modal
- Cards are clickable and filter the table when clicked
- Grid displays 3 columns (equal width)

**Pass/Fail**: ☐ Pass ☐ Fail  
**Comments**: ___________________________________________

---

### SECTION B: FILTERS & SEGMENTATION

#### TC-013: Filter by Product Group - Assortment
**Priority**: P0  
**User Role**: Brand Manager  
**Preconditions**: Dashboard loaded with all data visible

**Steps**:
1. Click on "Assortment" KPI card (count=62)
2. Observe changes in:
   - Card visual state (should show ring-2 ring-primary)
   - Violation table rows
   - Violation Types breakdown
   - Infringement Types breakdown
   - Brand Registry KPIs (should not change)

**Expected Results**:
- "Assortment" card highlights with ring border
- Table filters to show only 62 rows with master_type="Assortment"
- Violation Types counts recalculate based on filtered 62 records
- Infringement Types counts recalculate based on filtered 62 records
- "Total Active Violations" KPI updates to "62"
- "Estimated Monthly Revenue at Risk" updates to "$43,175.51"
- Brand Registry KPIs remain unchanged (show all cases regardless of product filter)

**Pass/Fail**: ☐ Pass ☐ Fail  
**Comments**: ___________________________________________

---

#### TC-014: Filter by Product Group - Others
**Priority**: P1  
**User Role**: Brand Manager  
**Preconditions**: No filters applied

**Steps**:
1. Click "Others" KPI card (count=16)
2. Verify table shows 16 rows
3. Verify revenue KPI shows "$83,830.46"
4. Click "Others" card again to deselect

**Expected Results**:
- First click: Filters to 16 "Others" records, card highlighted
- Second click: Clears filter, returns to all 78 records
- All KPIs return to original values after deselect

**Pass/Fail**: ☐ Pass ☐ Fail  
**Comments**: ___________________________________________

---

#### TC-015: Filter by Estimated Monthly Revenue at Risk
**Priority**: P0  
**User Role**: Brand Manager  
**Preconditions**: Dashboard with all data loaded

**Steps**:
1. Click "Estimated Monthly Revenue at Risk ($)" KPI card
2. Observe table filtering

**Expected Results**:
- Table filters to show only records where "lost sales" > $0
- Expected: Filters to records with actual revenue data (not $0 or empty)
- Card shows red ring-2 ring-red-500 border
- Violation Types and Infringement Types recalculate for revenue-generating violations only
- Click again to deselect and return to all records

**Pass/Fail**: ☐ Pass ☐ Fail  
**Comments**: ___________________________________________

---

#### TC-016: Filter by Brand Registry Case Status - Under Review
**Priority**: P0  
**User Role**: Enforcement Specialist  
**Preconditions**: Cases exist with "Under Review" status

**Test Data**:
- 15 cases with status = "Under Review" or "Under Additional Review"

**Steps**:
1. Click "Under Review" card in Brand Registry KPIs
2. Verify table filters to 15 rows
3. Verify all visible rows show status = "Under Review" in STATUS column
4. Verify other KPIs recalculate:
   - Total Active Violations = 15
   - Revenue updates to sum of 15 filtered records
   - Violation Types show counts for 15 records only

**Expected Results**:
- Table shows only 15 rows with matching status
- "Under Review" card highlights with yellow ring
- All KPIs dynamically update
- Click again to deselect

**Pass/Fail**: ☐ Pass ☐ Fail  
**Comments**: ___________________________________________

---

#### TC-017: Filter by Brand Registry Case Status - Missing Case ID
**Priority**: P1  
**User Role**: Enforcement Specialist  
**Preconditions**: Records exist with status but no case ID

**Test Data**:
- 6 records have caseStatus but caseId is empty

**Steps**:
1. Click "Missing Case ID" card (orange)
2. Verify table shows 6 rows
3. Check each row's "BRAND REGISTRY CASE ID" column is empty or shows "-"

**Expected Results**:
- Filters to 6 records with missing case IDs
- STATUS column shows various statuses (Under Review, Accepted, etc.) but CASE ID column is blank
- Card highlights with orange ring
- Helps users identify cases that need case ID entry

**Pass/Fail**: ☐ Pass ☐ Fail  
**Comments**: ___________________________________________

---

#### TC-018: Filter by Violation Type - Duplicate
**Priority**: P0  
**User Role**: Brand Manager  
**Preconditions**: Dashboard loaded

**Test Data**:
- 21 records have "Duplicate" in violation_type

**Steps**:
1. Click "Duplicate" card in Violation Types section
2. Verify table filters to 21 rows
3. Verify VIOLATION TYPE column for all visible rows contains "Duplicate"
4. Note some rows may show "Duplicate, Bundle" or "Duplicate, Image Violation"

**Expected Results**:
- Table shows 21 rows, all containing "Duplicate" in violation_type
- "Duplicate" card shows ring-2 ring-primary border
- Other Violation Type cards (Bundle, Image, Multipack) still show their full counts (not filtered)
- This allows users to see how many violations have multiple types
- Revenue KPI updates to sum of 21 filtered rows

**Pass/Fail**: ☐ Pass ☐ Fail  
**Comments**: ___________________________________________

---

#### TC-019: Filter by Infringement Type - Trademark
**Priority**: P0  
**User Role**: Brand Manager  
**Preconditions**: Records with Trademark infringement exist

**Test Data**:
- 1 record auto-detected with "Trademark Violation" from CSV

**Steps**:
1. Click "Trademark" card in Infringement Types section
2. Verify table filters to show record(s) with Trademark

**Expected Results**:
- Table shows records where:
  - violation_type contains "trademark" (case-insensitive), OR
  - User manually selected "Trademark" in case detail modal
- "Trademark" card highlights with purple ring
- Other infringement cards show full counts
- If user later selects "Trademark" in modal for more records, count increases dynamically

**Pass/Fail**: ☐ Pass ☐ Fail  
**Comments**: ___________________________________________

---

#### TC-020: Multiple Filters - Product Group + Violation Type
**Priority**: P1  
**User Role**: Brand Manager  
**Preconditions**: No filters applied

**Test Data**:
- Assortment + Duplicate: Expected X rows (intersection)

**Steps**:
1. Click "Assortment" KPI (filters to 62 rows)
2. Then click "Duplicate" in Violation Types
3. Verify table shows only records that are BOTH Assortment AND Duplicate

**Expected Results**:
- Table shows intersection of both filters
- Both cards show highlight rings
- Revenue and count KPIs update accordingly
- Deselecting one filter keeps the other active

**Pass/Fail**: ☐ Pass ☐ Fail  
**Comments**: ___________________________________________

---

#### TC-021: Multiple Filters - Case Status + Infringement Type
**Priority**: P1  
**User Role**: Enforcement Specialist  
**Preconditions**: No filters applied

**Steps**:
1. Click "Under Review" in Brand Registry KPIs
2. Click "Trademark" in Infringement Types
3. Verify table shows only records that are BOTH Under Review AND Trademark

**Expected Results**:
- Table shows intersection (records matching both criteria)
- If 0 results, table shows empty state message
- Both filter cards highlighted
- Clear one filter to expand results

**Pass/Fail**: ☐ Pass ☐ Fail  
**Comments**: ___________________________________________

---

#### TC-022: Filter by Organization Dropdown
**Priority**: P0  
**User Role**: Admin  
**Preconditions**: Multiple organizations exist in test data

**Test Data**:
- Organization A: 50 violations
- Organization B: 28 violations
- "All Organizations": 78 violations

**Steps**:
1. Open dashboard (default shows "All Organizations")
2. Click organization dropdown (top-left area)
3. Select "Organization A"
4. Verify filtering

**Expected Results**:
- Table filters to 50 rows for Organization A
- All KPIs recalculate based on Organization A data only
- Dropdown shows "Organization A" as selected
- Switch to "Organization B" - filters to 28 rows
- Switch back to "All Organizations" - shows all 78

**Pass/Fail**: ☐ Pass ☐ Fail  
**Comments**: ___________________________________________

---

#### TC-023: Filter by Marketplace Dropdown
**Priority**: P1  
**User Role**: Brand Manager  
**Preconditions**: Test data includes violations from different marketplaces

**Test Data**:
- Amazon US: 60 violations
- Amazon UK: 10 violations
- Amazon CA: 8 violations

**Steps**:
1. Locate marketplace dropdown (top area, next to organization)
2. Default shows "Amazon US"
3. Change to "Amazon UK"
4. Verify table and KPIs filter

**Expected Results**:
- Table shows only 10 UK violations
- All KPIs recalculate for UK data
- Dropdown displays selected marketplace
- Revenue shows in appropriate currency (if applicable)

**Pass/Fail**: ☐ Pass ☐ Fail  
**Comments**: ___________________________________________

---

#### TC-024: Date Range Filter - "Till Date"
**Priority**: P1  
**User Role**: Brand Manager  
**Preconditions**: Test data has violations with different detection dates

**Steps**:
1. Locate date range filter (top-right area with calendar icon)
2. Default shows "Till Date" (all records)
3. Click to open date picker
4. Select custom date range (e.g., Last 30 days)
5. Apply filter

**Expected Results**:
- Table filters to violations detected within selected date range
- All KPIs recalculate
- Date button shows selected range (e.g., "Last 30 days")
- Clear/reset returns to "Till Date"

**Pass/Fail**: ☐ Pass ☐ Fail  
**Comments**: ___________________________________________

---

### SECTION C: VIOLATION TABLE BEHAVIOR

#### TC-025: Table Column Headers Display
**Priority**: P1  
**User Role**: Brand Manager  
**Preconditions**: Dashboard loaded

**Steps**:
1. Scroll to violation table (below KPI sections)
2. Review all column headers

**Expected Results**:
- Table displays the following columns (left to right):
  1. Checkbox (for row selection)
  2. SUSPECT DETAILS (image + title + product code + seller name)
  3. VIOLATION TYPE
  4. INFRINGEMENT TYPE
  5. SOURCE
  6. ESTIMATED MONTHLY SALES (AT DETECTION)
  7. STATUS
  8. BRAND REGISTRY CASE STATUS
  9. BRAND REGISTRY CASE ID
  10. NOTE
  11. VERBIAGE (actions - eye icon)
- Headers are in uppercase, gray color, small font
- Columns are aligned properly

**Pass/Fail**: ☐ Pass ☐ Fail  
**Comments**: ___________________________________________

---

#### TC-026: Table Row Display - Suspect Details Column
**Priority**: P1  
**User Role**: Brand Manager  
**Preconditions**: Table has data

**Test Data**: Any violation record

**Steps**:
1. Observe first row's "SUSPECT DETAILS" column
2. Verify it shows:
   - Product image thumbnail (small size)
   - Product title (truncated if long)
   - Product code/ASIN
   - Seller name with Amazon icon

**Expected Results**:
- Image loads and is not broken
- Title is readable, truncated with ellipsis if too long
- Product code (e.g., B0GHPL4VQV) displays correctly
- Seller name shows with Amazon icon prefix
- Entire cell is compact and fits in table layout

**Pass/Fail**: ☐ Pass ☐ Fail  
**Comments**: ___________________________________________

---

#### TC-027: Table Row Display - Violation Type Column
**Priority**: P0  
**User Role**: Brand Manager  
**Preconditions**: Violations with multiple types exist

**Test Data**: Record with "Duplicate, Image Violation"

**Steps**:
1. Find a row with multiple violation types
2. Verify display format

**Expected Results**:
- Shows "Duplicate, Image" or similar (not truncated)
- Multiple types separated by comma
- Text wraps if necessary (not cut off)
- Font is readable (text-sm)

**Pass/Fail**: ☐ Pass ☐ Fail  
**Comments**: ___________________________________________

---

#### TC-028: Table Row Display - Estimated Monthly Sales Column
**Priority**: P0  
**User Role**: Brand Manager  
**Preconditions**: Test data includes sales values

**Test Data**:
- Record 1: lost sales = $15,234.56
- Record 2: lost sales = $0 or empty

**Steps**:
1. Verify records with revenue show dollar amount formatted correctly
2. Verify records without revenue show "$0" or "-"

**Expected Results**:
- Currency formatted with "$" and comma separators (e.g., "$15,234.56")
- Decimal places shown (2 digits)
- Zero values display as "$0"
- Right-aligned or center-aligned in column

**Pass/Fail**: ☐ Pass ☐ Fail  
**Comments**: ___________________________________________

---

#### TC-029: Table Row Display - Status Column
**Priority**: P1  
**User Role**: Brand Manager  
**Preconditions**: Test data with various statuses

**Steps**:
1. Review STATUS column for different rows
2. Verify badge color coding

**Expected Results**:
- Status shows as colored badge (e.g., "Pending" in yellow)
- Different statuses have different colors:
  - Pending: yellow
  - In Progress: blue
  - Resolved: green
  - (or similar color scheme)
- Badge has rounded corners, small padding
- Text is readable on badge background

**Pass/Fail**: ☐ Pass ☐ Fail  
**Comments**: ___________________________________________

---

#### TC-030: Table Row Display - Brand Registry Case Status Column
**Priority**: P0  
**User Role**: Enforcement Specialist  
**Preconditions**: Records with case statuses exist

**Test Data**:
- Record with "Under Review"
- Record with "Accepted"
- Record with "NA" or no status

**Steps**:
1. Review BRAND REGISTRY CASE STATUS column
2. Verify display for different statuses

**Expected Results**:
- Shows case status text (e.g., "Under Review", "Accepted", "Rejected")
- Empty/NA shows as "-" or blank
- Text is clear and readable
- No HTML/JSON artifacts visible

**Pass/Fail**: ☐ Pass ☐ Fail  
**Comments**: ___________________________________________

---

#### TC-031: Table Pagination - Page 1
**Priority**: P1  
**User Role**: Brand Manager  
**Preconditions**: More than 10 records exist (table shows 10 per page by default)

**Steps**:
1. Load dashboard with 78 records
2. Verify table shows first 10 rows
3. Check pagination controls at bottom of table

**Expected Results**:
- Table displays 10 rows
- Pagination shows "Page 1 of 8" or "1-10 of 78"
- Previous button is disabled
- Next button is enabled
- Page number buttons visible (1, 2, 3...)

**Pass/Fail**: ☐ Pass ☐ Fail  
**Comments**: ___________________________________________

---

#### TC-032: Table Pagination - Navigation
**Priority**: P1  
**User Role**: Brand Manager  
**Preconditions**: Multiple pages of data

**Steps**:
1. From page 1, click "Next" button
2. Verify page 2 loads
3. Click "Previous" button
4. Click page number "5" directly

**Expected Results**:
- Next: Advances to page 2, shows rows 11-20
- Previous: Returns to page 1
- Direct page click: Jumps to page 5
- Current page highlighted in pagination controls
- Table scrolls to top on page change

**Pass/Fail**: ☐ Pass ☐ Fail  
**Comments**: ___________________________________________

---

#### TC-033: Table Pagination - Change Rows Per Page
**Priority**: P2  
**User Role**: Brand Manager  
**Preconditions**: Table loaded

**Steps**:
1. Locate "Rows per page" dropdown (if available)
2. Change from 10 to 25
3. Verify table display

**Expected Results**:
- Table shows 25 rows
- Pagination updates to "1-25 of 78"
- Total pages reduced (e.g., "Page 1 of 4")
- Selection persists on page refresh (if session storage used)

**Pass/Fail**: ☐ Pass ☐ Fail  
**Comments**: ___________________________________________

---

#### TC-034: Table Sorting - By Estimated Monthly Sales
**Priority**: P1  
**User Role**: Brand Manager  
**Preconditions**: Table has data with varying revenue amounts

**Steps**:
1. Click on "ESTIMATED MONTHLY SALES" column header
2. Verify sort order (descending - highest first)
3. Click again to reverse sort (ascending - lowest first)

**Expected Results**:
- First click: Sorts descending, highest revenue at top
- Arrow icon shows sort direction (down arrow for descending)
- Second click: Sorts ascending, lowest at top
- Sort persists across pagination (page 2 also sorted)
- Third click: Returns to default/unsorted state

**Pass/Fail**: ☐ Pass ☐ Fail  
**Comments**: ___________________________________________

---

#### TC-035: Table Sorting - By Status
**Priority**: P2  
**User Role**: Brand Manager  
**Preconditions**: Records with various statuses

**Steps**:
1. Click "STATUS" column header to sort
2. Verify alphabetical or priority-based sorting

**Expected Results**:
- Sorts alphabetically (A-Z) or by priority level
- Sort direction indicated by arrow icon
- Reversible with second click

**Pass/Fail**: ☐ Pass ☐ Fail  
**Comments**: ___________________________________________

---

#### TC-036: Table Search - By Product Code
**Priority**: P1  
**User Role**: Brand Manager  
**Preconditions**: Table loaded

**Test Data**: Product code = "B0GHPL4VQV"

**Steps**:
1. Locate search box above table (if available)
2. Enter "B0GHPL4VQV"
3. Press Enter or click search icon

**Expected Results**:
- Table filters to show only matching row(s)
- KPIs do NOT update (search is client-side filtering)
- Clear search returns to full table
- Partial matches work (e.g., "B0GHP" finds the record)

**Pass/Fail**: ☐ Pass ☐ Fail  
**Comments**: ___________________________________________

---

#### TC-037: Table Search - By Seller Name
**Priority**: P2  
**User Role**: Brand Manager  
**Preconditions**: Table loaded

**Test Data**: Seller name = "ACME Sellers LLC"

**Steps**:
1. Enter seller name in search box
2. Verify filtering

**Expected Results**:
- Finds all rows with matching seller name
- Case-insensitive search
- Highlights or shows count of results

**Pass/Fail**: ☐ Pass ☐ Fail  
**Comments**: ___________________________________________

---

#### TC-038: Table Row Selection - Single Row
**Priority**: P2  
**User Role**: Brand Manager  
**Preconditions**: Table displayed

**Steps**:
1. Click checkbox on first table row
2. Verify row selection visual feedback
3. Click checkbox again to deselect

**Expected Results**:
- Checkbox shows checkmark when selected
- Row may highlight (e.g., light blue background)
- Selection count shows above table (e.g., "1 selected")
- Deselect removes checkmark and highlight

**Pass/Fail**: ☐ Pass ☐ Fail  
**Comments**: ___________________________________________

---

#### TC-039: Table Row Selection - Multiple Rows
**Priority**: P2  
**User Role**: Brand Manager  
**Preconditions**: Table displayed

**Steps**:
1. Select checkbox on rows 1, 3, 5
2. Verify "3 selected" message
3. Click "Select All" checkbox in header (if available)
4. Verify all 10 visible rows selected

**Expected Results**:
- Multiple checkboxes can be selected
- Count updates correctly
- "Select All" selects all rows on current page (or all 78 if implemented globally)
- Bulk actions enabled (if applicable, e.g., "Export Selected")

**Pass/Fail**: ☐ Pass ☐ Fail  
**Comments**: ___________________________________________

---

#### TC-040: Table Export to CSV - All Data
**Priority**: P0  
**User Role**: Brand Manager  
**Preconditions**: Dashboard loaded with data

**Steps**:
1. Click "Export" button (top-right area with download icon)
2. Verify CSV file download
3. Open CSV in Excel/spreadsheet app
4. Review contents

**Expected Results**:
- CSV file downloads with filename like "brand_violations_2025-02-05.csv"
- File includes all 78 rows (or filtered subset if filters applied)
- Columns match table structure:
  - Suspect Product Code, Title, Brand, Seller Name, Violation Type, Infringement Type, Source, Estimated Monthly Sales, Status, Case Status, Case ID, Note
- Data is properly formatted (no HTML tags, proper escaping of commas in titles)
- Currency values show as numbers without "$" (for Excel compatibility)

**Pass/Fail**: ☐ Pass ☐ Fail  
**Comments**: ___________________________________________

---

#### TC-041: Table Export to CSV - Filtered Data
**Priority**: P1  
**User Role**: Brand Manager  
**Preconditions**: Filters applied (e.g., Assortment only)

**Steps**:
1. Click "Assortment" to filter to 62 records
2. Click "Export" button
3. Open downloaded CSV

**Expected Results**:
- CSV contains only 62 filtered rows (not all 78)
- Export respects active filters
- Filename may include filter indicator (e.g., "brand_violations_Assortment_2025-02-05.csv")

**Pass/Fail**: ☐ Pass ☐ Fail  
**Comments**: ___________________________________________

---

### SECTION D: CASE WORKFLOW & END-TO-END ACTIONS

#### TC-042: Open Violation Detail Modal - Via Eye Icon
**Priority**: P0  
**User Role**: Brand Manager  
**Preconditions**: Table with data displayed

**Steps**:
1. Locate eye icon in VERBIAGE column (right-most)
2. Click eye icon on first row
3. Observe modal/dialog opens

**Expected Results**:
- Modal opens as overlay with dimmed background
- Modal title shows "Violation Details" or similar
- Modal displays:
  - Suspect product image and details (left side)
  - Master product image and details (right side for comparison)
  - Violation type checkboxes (Duplicate, Bundle, Image, Multipack)
  - Infringement type checkboxes (Trademark, Copyright, Patent)
  - Case status dropdown
  - Case ID input field
  - Notes textarea
  - Action buttons (Save, Cancel)
- Modal is scrollable if content exceeds viewport

**Pass/Fail**: ☐ Pass ☐ Fail  
**Comments**: ___________________________________________

---

#### TC-043: Violation Detail Modal - View Suspect Product Details
**Priority**: P1  
**User Role**: Brand Manager  
**Preconditions**: Modal opened for a specific violation

**Steps**:
1. In modal, observe "Suspect Product Details" section
2. Verify displayed information

**Expected Results**:
- Shows product image (larger size than table thumbnail)
- Shows title, ASIN/product code, brand name
- Shows seller name
- Shows suspect URL as clickable link (opens in new tab to Amazon)
- Shows rating, review count (if available)
- Shows bullet points, A+ content, description (if available)
- External link icon next to URL

**Pass/Fail**: ☐ Pass ☐ Fail  
**Comments**: ___________________________________________

---

#### TC-044: Violation Detail Modal - View Master Product Details
**Priority**: P1  
**User Role**: Brand Manager  
**Preconditions**: Modal opened

**Steps**:
1. Observe "Master Product Details" section (right side or below suspect)
2. Verify comparison information

**Expected Results**:
- Shows master product image
- Shows master title, ASIN, brand
- Shows master URL as clickable link
- Shows master bullet points, A+, description
- Layout facilitates side-by-side comparison with suspect
- If multiple master products exist (top 5), shows all or allows toggling between them

**Pass/Fail**: ☐ Pass ☐ Fail  
**Comments**: ___________________________________________

---

#### TC-045: Violation Detail Modal - Select Violation Types
**Priority**: P0  
**User Role**: Brand Manager  
**Preconditions**: Modal opened, violation has one violation type pre-selected from CSV

**Test Data**: Record initially has "Duplicate" from CSV

**Steps**:
1. Observe "Select Violation Type" section with checkboxes
2. Note "Duplicate" is already checked (from CSV data)
3. Check "Bundle" checkbox as well
4. Click "Save"
5. Close modal
6. Verify table VIOLATION TYPE column now shows "Duplicate, Bundle"

**Expected Results**:
- CSV violation types are pre-populated (checked on modal open)
- Additional types can be added by checking boxes
- Types can be unchecked (e.g., uncheck Duplicate, keep only Bundle)
- Save persists changes
- Table column updates immediately
- Violation Types KPI recalculates if applicable

**Pass/Fail**: ☐ Pass ☐ Fail  
**Comments**: ___________________________________________

---

#### TC-046: Violation Detail Modal - Select Infringement Types
**Priority**: P0  
**User Role**: Brand Manager  
**Preconditions**: Modal opened

**Steps**:
1. Locate "Select Infringement Type" section
2. Check "Trademark" checkbox
3. Check "Copyright" checkbox
4. Click "Save"
5. Close modal and verify table INFRINGEMENT TYPE column shows "Trademark, Copyright"
6. Verify "Trademark" and "Copyright" cards in Infringement Types KPI increment by 1

**Expected Results**:
- Multiple infringement types can be selected
- Infringement types are user-driven (not from CSV except Trademark auto-detect)
- Save updates the violation record
- Table reflects changes immediately
- Infringement Types KPI cards update counts and revenue

**Pass/Fail**: ☐ Pass ☐ Fail  
**Comments**: ___________________________________________

---

#### TC-047: Update Case Status - Change from Pending to In Progress
**Priority**: P0  
**User Role**: Enforcement Specialist  
**Preconditions**: Record has status = "Pending"

**Steps**:
1. Open modal for a Pending violation
2. Locate "Case Status" dropdown (currently shows "Pending")
3. Click dropdown and select "In Progress"
4. Click "Save"
5. Close modal
6. Verify table STATUS column shows "In Progress" (with appropriate badge color)

**Expected Results**:
- Status dropdown shows current status as default
- All available statuses listed (Pending, In Progress, Resolved, Closed, etc.)
- Selection saves correctly
- Table updates immediately
- No page refresh required

**Pass/Fail**: ☐ Pass ☐ Fail  
**Comments**: ___________________________________________

---

#### TC-048: Update Brand Registry Case Status - Set to "Under Review"
**Priority**: P0  
**User Role**: Enforcement Specialist  
**Preconditions**: Record has caseStatus = "NA" or null

**Steps**:
1. Open modal for violation without case status
2. Locate "Brand Registry Case Status" dropdown
3. Select "Under Review"
4. Click "Save"
5. Close modal
6. Verify table BRAND REGISTRY CASE STATUS column shows "Under Review"
7. Verify "Under Review" KPI in Brand Registry KPIs increments by 1
8. Verify "Cases Filed" KPI also increments by 1

**Expected Results**:
- Case status dropdown populated with Brand Registry status options:
  - Under Review, Under Additional Review, Accepted, Partially Accepted, Rejected, Closed
- Selection saves and updates record
- Brand Registry KPIs recalculate immediately
- If status set but Case ID missing, "Missing Case ID" KPI increments

**Pass/Fail**: ☐ Pass ☐ Fail  
**Comments**: ___________________________________________

---

#### TC-049: Add Brand Registry Case ID
**Priority**: P0  
**User Role**: Enforcement Specialist  
**Preconditions**: Record has caseStatus = "Under Review" but no Case ID

**Test Data**: Case ID = "BR-12345-2025"

**Steps**:
1. Open modal for violation with status but no Case ID
2. Locate "Brand Registry Case ID" input field (should be empty)
3. Enter "BR-12345-2025"
4. Click "Save"
5. Close modal
6. Verify table BRAND REGISTRY CASE ID column shows "BR-12345-2025"
7. Verify "Missing Case ID" KPI decrements by 1 (if this was counted)

**Expected Results**:
- Case ID input accepts alphanumeric and special characters
- No validation errors for valid formats
- Save persists the Case ID
- Table updates immediately
- Missing Case ID KPI updates if applicable

**Pass/Fail**: ☐ Pass ☐ Fail  
**Comments**: ___________________________________________

---

#### TC-050: Add Note to Violation
**Priority**: P1  
**User Role**: Brand Manager  
**Preconditions**: Modal opened

**Test Data**: Note = "Contacted seller on 2025-02-01. Awaiting response."

**Steps**:
1. Locate "Note" textarea in modal
2. Enter note text
3. Click "Save"
4. Close and reopen modal for same violation
5. Verify note persists

**Expected Results**:
- Textarea allows multi-line text entry
- Character limit (if any) indicated and enforced
- Save stores the note
- Note displays in table NOTE column (truncated with ellipsis if long)
- Hover or click on note in table shows full text (tooltip or modal)

**Pass/Fail**: ☐ Pass ☐ Fail  
**Comments**: ___________________________________________

---

#### TC-051: Update Multiple Fields in Single Save
**Priority**: P1  
**User Role**: Enforcement Specialist  
**Preconditions**: Modal opened for violation

**Steps**:
1. Open modal
2. Select "Trademark" infringement type
3. Change case status to "Under Review"
4. Enter Case ID "BR-99999-2025"
5. Add note "Expedited review requested"
6. Click "Save"
7. Close modal
8. Verify all fields updated in table

**Expected Results**:
- All changes saved in single transaction
- No partial updates (all or nothing)
- Table reflects all changes immediately
- KPIs update for all affected metrics (Infringement Types, Case Status, Missing Case ID)

**Pass/Fail**: ☐ Pass ☐ Fail  
**Comments**: ___________________________________________

---

#### TC-052: Cancel Modal Without Saving
**Priority**: P1  
**User Role**: Brand Manager  
**Preconditions**: Modal opened

**Steps**:
1. Make several changes (change status, add note, check violation types)
2. Click "Cancel" button (or X icon to close modal)
3. Reopen modal for same violation

**Expected Results**:
- Cancel closes modal without saving
- No changes persist
- Reopening modal shows original values (pre-edit state)
- No error messages or warnings

**Pass/Fail**: ☐ Pass ☐ Fail  
**Comments**: ___________________________________________

---

#### TC-053: Modal Validation - Required Case ID When Status Set
**Priority**: P2  
**User Role**: Enforcement Specialist  
**Preconditions**: Modal opened

**Steps**:
1. Set Brand Registry Case Status to "Accepted"
2. Leave Case ID field empty
3. Click "Save"
4. Observe validation behavior (if implemented)

**Expected Results**:
- If validation exists: Error message shows "Case ID required when status is set"
- If no validation: Save succeeds but record appears in "Missing Case ID" KPI
- (Requirement depends on business rules)

**Pass/Fail**: ☐ Pass ☐ Fail  
**Comments**: ___________________________________________

---

#### TC-054: End-to-End Workflow - Create Case Through Resolution
**Priority**: P0  
**User Role**: Enforcement Specialist  
**Preconditions**: New violation record with no case status

**Test Data**:
- Violation: Product code B0TESTCASE001
- Case ID: BR-77777-2025

**Steps**:
1. Open modal for violation
2. Select violation types: Duplicate, Image
3. Select infringement type: Trademark
4. Set case status to "Under Review"
5. Enter Case ID: BR-77777-2025
6. Add note: "Initial case submission"
7. Save and close modal
8. Verify "Under Review" KPI = +1
9. Verify "Cases Filed" KPI = +1
10. Verify "Trademark" infringement KPI = +1
11. Later, reopen modal
12. Change case status to "Accepted"
13. Update note: "Case accepted on 2025-02-10"
14. Save
15. Verify "Under Review" KPI = -1
16. Verify "Accepted" KPI = +1

**Expected Results**:
- Full workflow executes smoothly
- All KPIs update correctly at each step
- Data persists across sessions
- No data loss or corruption
- Audit trail (if implemented) tracks all changes

**Pass/Fail**: ☐ Pass ☐ Fail  
**Comments**: ___________________________________________

---

### SECTION E: ERROR STATES & EDGE CASES

#### TC-055: No Data Scenario - Empty Table
**Priority**: P1  
**User Role**: Brand Manager  
**Preconditions**: Database/CSV has zero violation records, OR all records filtered out

**Steps**:
1. Load dashboard with no data (or apply filter that results in 0 matches)
2. Observe table area

**Expected Results**:
- Table shows empty state message: "No violations found" or similar
- Optional: Helpful message like "Try adjusting your filters" or "Upload CSV data to get started"
- Optional: Empty state illustration or icon
- KPIs show "0" or "$0" appropriately
- No error messages or broken UI

**Pass/Fail**: ☐ Pass ☐ Fail  
**Comments**: ___________________________________________

---

#### TC-056: API Failure Scenario - 500 Server Error
**Priority**: P1  
**User Role**: Brand Manager  
**Preconditions**: Simulate API failure (or test in environment where backend is down)

**Steps**:
1. Load dashboard when API is unavailable
2. Observe error handling

**Expected Results**:
- Dashboard shows error state: "Unable to load data. Please try again later."
- Optional: Retry button to attempt reload
- KPIs show loading skeletons or "—" placeholders
- No JavaScript console errors breaking the UI
- User can still navigate or access settings

**Pass/Fail**: ☐ Pass ☐ Fail  
**Comments**: ___________________________________________

---

#### TC-057: API Timeout Scenario
**Priority**: P2  
**User Role**: Brand Manager  
**Preconditions**: Simulate slow API response (>30 seconds)

**Steps**:
1. Load dashboard with simulated timeout
2. Observe loading state and timeout handling

**Expected Results**:
- Loading spinner shows while waiting
- After timeout (e.g., 30s), error message appears: "Request timed out. Please refresh."
- Refresh button available
- No infinite loading state

**Pass/Fail**: ☐ Pass ☐ Fail  
**Comments**: ___________________________________________

---

#### TC-058: Partial Data - Missing Revenue Field
**Priority**: P2  
**User Role**: Brand Manager  
**Preconditions**: Some violations have null/empty "lost sales" field

**Steps**:
1. Load dashboard with mixed data (some with revenue, some without)
2. Verify handling of empty revenue fields

**Expected Results**:
- Table shows "$0" or "—" for records without revenue
- Revenue KPI calculates sum of available data (ignores nulls, not treats as 0)
- No "NaN" or "undefined" displayed
- Sorting by revenue places null values at end (or beginning, consistently)

**Pass/Fail**: ☐ Pass ☐ Fail  
**Comments**: ___________________________________________

---

#### TC-059: Partial Data - Missing Seller Name
**Priority**: P2  
**User Role**: Brand Manager  
**Preconditions**: Violation records with null/empty seller name

**Steps**:
1. View table with records missing seller name
2. Check display

**Expected Results**:
- Shows "Unknown Seller" or "—" placeholder
- Does not break table layout
- Search still works for other fields

**Pass/Fail**: ☐ Pass ☐ Fail  
**Comments**: ___________________________________________

---

#### TC-060: Partial Data - Missing Case ID (Already Tested in TC-049, TC-053)
**Priority**: P1  
**User Role**: Enforcement Specialist  
**Preconditions**: Case status set but Case ID empty

**Expected Results** (recap):
- Table shows blank or "—" in Case ID column
- "Missing Case ID" KPI counts these records
- User can add Case ID later via modal

**Pass/Fail**: ☐ Pass ☐ Fail  
**Comments**: ___________________________________________

---

#### TC-061: Very Large Numbers - Revenue Exceeds $1M
**Priority**: P2  
**User Role**: Brand Manager  
**Preconditions**: Test data includes violation with lost sales = $1,234,567.89

**Steps**:
1. Load dashboard with high-revenue violation
2. Verify display in table and KPI

**Expected Results**:
- Revenue displays as "$1,234,567.89" (with commas)
- No truncation or scientific notation (e.g., "1.23e6")
- Cell width accommodates large numbers without overflow
- Sorting still works correctly

**Pass/Fail**: ☐ Pass ☐ Fail  
**Comments**: ___________________________________________

---

#### TC-062: Long Product Titles - 200+ Characters
**Priority**: P2  
**User Role**: Brand Manager  
**Preconditions**: Violation with very long title (e.g., 250 characters)

**Steps**:
1. View table row with long title
2. Verify truncation and display

**Expected Results**:
- Title truncates with ellipsis ("...") in table (e.g., first 50 chars)
- Full title visible in modal detail view
- Hover tooltip shows full title (optional)
- No horizontal scroll on table

**Pass/Fail**: ☐ Pass ☐ Fail  
**Comments**: ___________________________________________

---

#### TC-063: Long URLs - Extremely Long Amazon URLs
**Priority**: P2  
**User Role**: Brand Manager  
**Preconditions**: Violation with URL >500 characters (with tracking params)

**Steps**:
1. View suspect URL in table or modal
2. Verify display and link functionality

**Expected Results**:
- URL truncates in table, shows domain + "..." or just displays as "View" link
- Full URL accessible in modal (scrollable text box or clickable link)
- Clicking link opens correct Amazon page in new tab
- No broken links or layout issues

**Pass/Fail**: ☐ Pass ☐ Fail  
**Comments**: ___________________________________________

---

#### TC-064: Performance - Load Time with 1000+ Records
**Priority**: P2  
**User Role**: Brand Manager  
**Preconditions**: Test dataset with 1000 violation records

**Steps**:
1. Load dashboard
2. Measure time from page load to table fully rendered
3. Test filter application speed
4. Test pagination speed

**Expected Results**:
- Initial load completes within 5 seconds (or acceptable threshold)
- Table renders without lag
- Applying filters takes <1 second
- Pagination page changes are instant (<500ms)
- No browser freezing or "unresponsive script" warnings

**Pass/Fail**: ☐ Pass ☐ Fail  
**Comments**: ___________________________________________

---

#### TC-065: Unauthorized Access - Role-Based Restrictions
**Priority**: P1  
**User Role**: Read-Only User (if applicable)  
**Preconditions**: User account with read-only permissions

**Steps**:
1. Login as read-only user
2. Attempt to open violation detail modal
3. Attempt to click "Save" button (if modal opens)

**Expected Results**:
- If read-only: Modal opens in view-only mode, no edit controls shown
- Or: Modal opens but all inputs are disabled (grayed out)
- Or: Save button is hidden or disabled
- Attempting save shows message: "You do not have permission to edit violations"
- Export button may be available (depends on role permissions)

**Pass/Fail**: ☐ Pass ☐ Fail  
**Comments**: ___________________________________________

---

#### TC-066: Concurrent Edits - Two Users Edit Same Record
**Priority**: P2  
**User Role**: Two Brand Managers (User A, User B)  
**Preconditions**: Both users logged in, same violation open in modal

**Steps**:
1. User A opens modal for violation X
2. User B opens modal for same violation X
3. User A changes status to "In Progress" and saves
4. User B (still has old modal open) changes status to "Resolved" and saves
5. Verify conflict handling

**Expected Results**:
- Last write wins: User B's change overwrites User A's (if no conflict detection)
- Or: User B sees error: "This record was modified by another user. Please refresh."
- Or: Optimistic locking prevents conflict with warning message
- Data integrity maintained (no corrupted records)

**Pass/Fail**: ☐ Pass ☐ Fail  
**Comments**: ___________________________________________

---

### SECTION F: UX CONSISTENCY & RESPONSIVE BEHAVIOR

#### TC-067: Responsive Layout - Laptop Screen (1920x1080)
**Priority**: P1  
**User Role**: Brand Manager  
**Preconditions**: Browser resized to 1920x1080

**Steps**:
1. Load dashboard at full HD resolution
2. Verify layout

**Expected Results**:
- Top KPI row displays 6 cards in single row (grid-cols-6)
- Brand Registry KPIs and Violation/Infringement panels side-by-side (grid-cols-2)
- Violation Types show 4 cards in a row
- Infringement Types show 3 cards in a row
- Table columns all visible without horizontal scroll
- No overlapping cards or text

**Pass/Fail**: ☐ Pass ☐ Fail  
**Comments**: ___________________________________________

---

#### TC-068: Responsive Layout - Tablet Screen (768x1024)
**Priority**: P1  
**User Role**: Brand Manager  
**Preconditions**: Browser resized to tablet size or tested on iPad

**Steps**:
1. Load dashboard on tablet viewport
2. Verify responsive behavior

**Expected Results**:
- Top KPI row wraps to 2-3 cards per row (grid-cols-2 or grid-cols-3)
- Brand Registry and Violation panels stack vertically (grid-cols-1)
- Violation Types show 2 cards per row
- Infringement Types show 2 cards per row
- Table may require horizontal scroll or columns hide (responsive design)
- Touch targets are large enough for finger taps (minimum 44x44px)

**Pass/Fail**: ☐ Pass ☐ Fail  
**Comments**: ___________________________________________

---

#### TC-069: Responsive Layout - Mobile Screen (375x667)
**Priority**: P2  
**User Role**: Brand Manager  
**Preconditions**: Browser resized to mobile size (iPhone SE)

**Steps**:
1. Load dashboard on mobile viewport
2. Check usability

**Expected Results**:
- All KPI cards stack vertically (grid-cols-1)
- All panels stack vertically
- Table may switch to card view or require horizontal scroll
- Filters accessible via hamburger menu or dropdown (if mobile-optimized)
- Text remains readable (no tiny fonts)
- Buttons and links are tappable

**Pass/Fail**: ☐ Pass ☐ Fail  
**Comments**: ___________________________________________

---

#### TC-070: No Overlapping Cards or Text
**Priority**: P1  
**User Role**: Brand Manager  
**Preconditions**: Dashboard loaded at various screen sizes

**Steps**:
1. Resize browser from 1920px down to 1024px, 768px
2. Check for visual glitches

**Expected Results**:
- No cards overlap each other
- Text does not overflow containers
- Images do not break layout
- Borders and spacing consistent
- No z-index issues causing elements to cover others unintentionally

**Pass/Fail**: ☐ Pass ☐ Fail  
**Comments**: ___________________________________________

---

#### TC-071: Tooltips and Labels Visibility
**Priority**: P2  
**User Role**: Brand Manager  
**Preconditions**: Dashboard loaded

**Steps**:
1. Hover over KPI cards (check for tooltips explaining the metric)
2. Hover over info icon next to "AM Actions & Validations" title (if present)
3. Hover over table column headers (check for sort icons or tooltips)

**Expected Results**:
- Tooltips appear on hover (if implemented)
- Tooltips display helpful explanations (not generic "click here")
- Tooltips do not block content or require scrolling to read
- Tooltips disappear on mouse-out

**Pass/Fail**: ☐ Pass ☐ Fail  
**Comments**: ___________________________________________

---

#### TC-072: Empty State Messages Helpful
**Priority**: P2  
**User Role**: Brand Manager  
**Preconditions**: No data or filtered to 0 results

**Steps**:
1. Apply filter resulting in no matches (e.g., filter by non-existent organization)
2. Read empty state message

**Expected Results**:
- Message is clear: "No violations match your current filters"
- Suggests action: "Try changing or clearing filters"
- Optional: "Clear Filters" button displayed
- Message is centered and styled (not plain black text on white)

**Pass/Fail**: ☐ Pass ☐ Fail  
**Comments**: ___________________________________________

---

#### TC-073: Consistent Button Styling and States
**Priority**: P2  
**User Role**: Brand Manager  
**Preconditions**: Dashboard and modal loaded

**Steps**:
1. Review all buttons: Export, Refresh, Save, Cancel
2. Verify consistent design (color, size, font, border-radius)
3. Test hover, active, disabled states

**Expected Results**:
- Primary buttons (Save, Export) have consistent color (e.g., blue bg-primary)
- Secondary buttons (Cancel) have outline or ghost style
- Hover state changes color or shows shadow
- Disabled buttons are grayed out and non-clickable
- Button text is readable (good contrast ratio)

**Pass/Fail**: ☐ Pass ☐ Fail  
**Comments**: ___________________________________________

---

#### TC-074: Accessibility - Keyboard Navigation
**Priority**: P2  
**User Role**: Power User  
**Preconditions**: Dashboard loaded

**Steps**:
1. Use Tab key to navigate through dashboard
2. Verify focus order: KPIs → table → pagination → modal (if opened)
3. Use Enter/Space to activate buttons and checkboxes
4. Use Esc key to close modal

**Expected Results**:
- All interactive elements are keyboard-accessible
- Focus indicators visible (outline or highlight on focused element)
- Logical tab order (left-to-right, top-to-bottom)
- Enter/Space activates buttons correctly
- Esc closes modal without saving

**Pass/Fail**: ☐ Pass ☐ Fail  
**Comments**: ___________________________________________

---

#### TC-075: Color Contrast - WCAG AA Compliance
**Priority**: P2  
**User Role**: QA Tester  
**Preconditions**: Dashboard loaded

**Steps**:
1. Use browser dev tools or contrast checker tool
2. Verify text-to-background contrast ratios:
   - KPI card text (gray on white)
   - Table text (black/gray on white)
   - Badge text (e.g., yellow text on yellow background for "Pending")
   - Button text (white on blue)

**Expected Results**:
- All text meets WCAG AA standard (4.5:1 for normal text, 3:1 for large text)
- No low-contrast combinations that are hard to read
- Status badges have sufficient contrast (or use icons in addition to color)

**Pass/Fail**: ☐ Pass ☐ Fail  
**Comments**: ___________________________________________

---

## 4. UAT SIGN-OFF

### Environment Details
| Item | Value |
|------|-------|
| Environment URL | https://uat.brandviolation.app |
| Build Version | v2.5.0-UAT |
| Test Data Set | UAT_Dataset_2024_Q1 |
| Testing Period | February 5-12, 2025 |
| Browsers Tested | Chrome 120, Firefox 120, Safari 17 |

### UAT Participants
| Name | Role | Email |
|------|------|-------|
| [Name] | Brand Manager | [email] |
| [Name] | Enforcement Specialist | [email] |
| [Name] | QA Lead | [email] |
| [Name] | Product Owner | [email] |

### Sign-off Checklist
- ☐ All P0 (critical) test cases passed
- ☐ 95%+ of P1 (high priority) test cases passed
- ☐ No P0 or P1 bugs open
- ☐ Data integrity verified (all saved data persists correctly)
- ☐ Performance acceptable (load times <5 seconds)
- ☐ Responsive design tested on laptop, tablet, mobile
- ☐ Export functionality tested and data accuracy confirmed
- ☐ End-to-end workflows tested and working
- ☐ Known issues documented in release notes (if any P2 bugs remain)

### Final Approval

| Name | Role | Date | Signature | Pass/Fail | Notes |
|------|------|------|-----------|-----------|-------|
| _____________ | Brand Manager | ___/___/2025 | ________________ | ☐ Pass ☐ Fail | __________ |
| _____________ | Enforcement Specialist | ___/___/2025 | ________________ | ☐ Pass ☐ Fail | __________ |
| _____________ | QA Lead | ___/___/2025 | ________________ | ☐ Pass ☐ Fail | __________ |
| _____________ | Product Owner | ___/___/2025 | ________________ | ☐ Pass ☐ Fail | __________ |

### Overall UAT Result: ☐ APPROVED FOR PRODUCTION ☐ REQUIRES REWORK

---

## APPENDIX A: TEST DATA REQUIREMENTS

For comprehensive UAT execution, the test environment must include:

1. **Diverse Violation Records** (minimum 150):
   - Mix of product groups: Assortment (60%), Others (20%), 1P (10%), Assortment Variations (10%)
   - Violation types: Duplicate (30%), Bundle (15%), Image (10%), Multipack (40%), combinations (5%)
   - Revenue range: $0 (20%), $1-$1000 (30%), $1000-$10000 (30%), >$10000 (20%)
   
2. **Case Statuses**:
   - 20% with no case status (NA)
   - 30% Under Review
   - 20% Accepted/Partially Accepted
   - 10% Rejected
   - 10% Closed
   - 10% with status but no Case ID (for "Missing Case ID" testing)

3. **Multiple Organizations**:
   - Org A: 50 violations
   - Org B: 30 violations
   - Org C: 70 violations

4. **Marketplaces**:
   - Amazon US (70%)
   - Amazon UK (20%)
   - Amazon CA (10%)

5. **Edge Cases**:
   - 5 records with revenue >$100,000
   - 10 records with titles >150 characters
   - 5 records with missing seller names
   - 5 records with missing images (broken URLs)

---

## APPENDIX B: DEFECT LOGGING TEMPLATE

When a test case fails, log defect using this format:

**Defect ID**: BUG-XXX  
**Test Case ID**: TC-XXX  
**Title**: [Brief description]  
**Severity**: P0 / P1 / P2  
**Priority**: Critical / High / Medium / Low  
**Steps to Reproduce**:
1. [Step 1]
2. [Step 2]
3. [Step 3]

**Expected Result**: [What should happen]  
**Actual Result**: [What actually happened]  
**Environment**: UAT (v2.5.0), Chrome 120, Windows 10  
**Screenshot/Video**: [Attach evidence]  
**Assigned To**: [Developer name]  
**Status**: Open / In Progress / Fixed / Closed  

---

**Document Version**: 1.0  
**Last Updated**: February 5, 2025  
**Prepared By**: QA Team  
**Approved By**: [Product Owner Name]

---
**END OF UAT DOCUMENT**
