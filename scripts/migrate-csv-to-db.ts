import { readFile } from "node:fs/promises"
import path from "node:path"
import { fileURLToPath } from "node:url"

import Papa from "papaparse"
import { type Pool } from "pg"

import {
  closePool,
  getPool,
  quoteIdentifier,
} from "../lib/db"
import type {
  AMViolationRecord,
  KeywordRecord,
  LegacyViolationRecord,
  ProductStatusHistoryRecord,
} from "../lib/db-types"

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const projectRoot = path.resolve(__dirname, "..")

const CREATE_TABLES_SQL_PATH = path.join(projectRoot, "scripts", "create-tables.sql")
const CSV_DIR = path.join(projectRoot, "public")
const PRODUCT_STATUS_SNAPSHOT_DATE = "2026-03-30"
const BATCH_SIZE = 500

type CsvRow = Record<string, string>

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0
}

function toNullableText(value: unknown) {
  if (!isNonEmptyString(value)) {
    return null
  }

  return value.trim()
}

function toNullableInteger(value: unknown) {
  if (!isNonEmptyString(value)) {
    return null
  }

  const parsed = Number.parseInt(value.trim(), 10)
  return Number.isFinite(parsed) ? parsed : null
}

async function parseCsvFile<T extends CsvRow>(filePath: string): Promise<T[]> {
  const fileContents = await readFile(filePath, "utf8")
  const result = Papa.parse<T>(fileContents, {
    header: true,
    skipEmptyLines: true,
  })

  if (result.errors.length > 0) {
    const firstError = result.errors[0]
    console.warn(
      `[db:migrate] ${path.basename(filePath)} reported ${result.errors.length} parse warning(s). Continuing with recovered rows. First warning: ${firstError.message}`,
    )
  }

  if (!result.data.length) {
    throw new Error(`Failed to parse ${path.basename(filePath)}: no rows were recovered.`)
  }

  return result.data
}

function mapAmViolationRow(row: CsvRow): AMViolationRecord | null {
  const suspectProductCode = toNullableText(row.suspect_product_code)
  if (!suspectProductCode) {
    return null
  }

  return {
    org_id: toNullableText(row.org_id),
    org_name: toNullableText(row.org_name) ?? toNullableText(row.Brands) ?? "",
    platform: toNullableText(row.platform) ?? toNullableText(row.Platform) ?? "Amazon",
    region: toNullableText(row.region) ?? "US",
    period: toNullableText(row.period) ?? toNullableText(row.Date),
    suspect_product_code: suspectProductCode,
    suspect_title: toNullableText(row.suspect_title),
    suspect_brand: toNullableText(row.suspect_brand),
    suspect_all_images: toNullableText(row.suspect_all_images) ?? toNullableText(row.Suspect_Image_Rainforest),
    suspect_bullet_points: toNullableText(row.suspect_bullet_points),
    suspect_a_plus: toNullableText(row.suspect_a_plus) ?? toNullableText(row.suspect_a_plus_content),
    suspect_description: toNullableText(row.suspect_description),
    suspect_category: toNullableText(row.suspect_category),
    suspect_rating: toNullableText(row.suspect_rating),
    suspect_review_count: toNullableText(row.suspect_review_count) ?? toNullableText(row.suspect_review_counts),
    suspect_url: toNullableText(row.suspect_url),
    reseller_url: toNullableText(row.reseller_url) ?? toNullableText(row["Reseller URL"]),
    product_code: toNullableText(row.product_code) ?? toNullableText(row["Master ASIN"]),
    suspect_reseller_name: toNullableText(row.suspect_reseller_name) ?? toNullableText(row.sellers_last_30_days),
    lost_sales: toNullableText(row.lost_sales) ?? toNullableText(row["lost sales"]),
    master_title: toNullableText(row.master_title),
    master_brand: toNullableText(row.master_brand),
    master_all_images: toNullableText(row.master_all_images),
    master_bullet_points: toNullableText(row.master_bullet_points),
    master_a_plus: toNullableText(row.master_a_plus),
    master_description: toNullableText(row.master_description),
    master_category: toNullableText(row.master_category),
    master_rating: toNullableText(row.master_rating),
    master_review_count: toNullableText(row.master_review_count),
    master_type: toNullableText(row.master_type),
    violation_type: toNullableText(row.violation_type) ?? toNullableText(row["Violation Type"]),
    pc_category: toNullableText(row.pc_category),
    pc_brand: toNullableText(row.pc_brand),
    rt_team_status: toNullableText(row.rt_team_status) ?? toNullableText(row["RT Team Status"]),
    rt_team_member: toNullableText(row.rt_team_member) ?? toNullableText(row["RT Team Member"]),
    comment: toNullableText(row.comment) ?? toNullableText(row.Comment),
    product_status: "Active",
    product_status_date: PRODUCT_STATUS_SNAPSHOT_DATE,
  }
}

function mapLegacyViolationRow(row: CsvRow): LegacyViolationRecord | null {
  const suspectProductCode = toNullableText(row.suspect_product_code)
  const orgName = toNullableText(row.org_name)
  if (!suspectProductCode || !orgName) {
    return null
  }

  return {
    org_name: orgName,
    suspect_product_code: suspectProductCode,
    suspect_image: toNullableText(row.suspect_image),
    suspect_url: toNullableText(row.suspect_url),
    suspect_title: toNullableText(row.suspect_title),
    suspect_brand: toNullableText(row.suspect_brand),
    top_5_masters: toNullableText(row.top_5_masters),
    master_product_code_1: toNullableText(row.master_product_code_1),
    master_title_1: toNullableText(row.master_title_1),
    master_brand_1: toNullableText(row.master_brand_1),
    master_image_1: toNullableText(row.master_image_1),
    master_product_code_2: toNullableText(row.master_product_code_2),
    master_title_2: toNullableText(row.master_title_2),
    master_brand_2: toNullableText(row.master_brand_2),
    master_image_2: toNullableText(row.master_image_2),
    master_product_code_3: toNullableText(row.master_product_code_3),
    master_title_3: toNullableText(row.master_title_3),
    master_brand_3: toNullableText(row.master_brand_3),
    master_image_3: toNullableText(row.master_image_3),
    master_product_code_4: toNullableText(row.master_product_code_4),
    master_title_4: toNullableText(row.master_title_4),
    master_brand_4: toNullableText(row.master_brand_4),
    master_image_4: toNullableText(row.master_image_4),
    master_product_code_5: toNullableText(row.master_product_code_5),
    master_title_5: toNullableText(row.master_title_5),
    master_brand_5: toNullableText(row.master_brand_5),
    master_image_5: toNullableText(row.master_image_5),
  }
}

function mapKeywordRow(row: CsvRow, platform: "Amazon" | "Walmart"): KeywordRecord | null {
  const keyword = toNullableText(row.keyword)
  const orgName = toNullableText(row.org_name)
  if (!keyword || !orgName) {
    return null
  }

  return {
    keyword,
    client_name: toNullableText(row.client_name),
    org_id: toNullableText(row.org_id),
    org_name: orgName,
    number_of_pages: toNullableInteger(row.number_of_pages),
    region: toNullableText(row.region),
    platform,
    period: toNullableText(row.period),
  }
}

function buildProductStatusHistoryRows(
  amViolations: AMViolationRecord[],
): ProductStatusHistoryRecord[] {
  return amViolations.map((row) => ({
    suspect_product_code: row.suspect_product_code,
    status: "Active",
    observed_date: PRODUCT_STATUS_SNAPSHOT_DATE,
  }))
}

async function loadSourceData() {
  const [amCsvRows, legacyCsvRows, amazonKeywordRows, walmartKeywordRows] = await Promise.all([
    parseCsvFile<CsvRow>(path.join(CSV_DIR, "New_AM_Data.csv")),
    parseCsvFile<CsvRow>(path.join(CSV_DIR, "BrandViolation_v2.csv")),
    parseCsvFile<CsvRow>(path.join(CSV_DIR, "keywords_amazon.csv")),
    parseCsvFile<CsvRow>(path.join(CSV_DIR, "keywords_walmart.csv")),
  ])

  const amViolations = amCsvRows.map(mapAmViolationRow).filter((row): row is AMViolationRecord => row !== null)
  const legacyViolations = legacyCsvRows
    .map(mapLegacyViolationRow)
    .filter((row): row is LegacyViolationRecord => row !== null)
  const amazonKeywords = amazonKeywordRows
    .map((row) => mapKeywordRow(row, "Amazon"))
    .filter((row): row is KeywordRecord => row !== null)
  const walmartKeywords = walmartKeywordRows
    .map((row) => mapKeywordRow(row, "Walmart"))
    .filter((row): row is KeywordRecord => row !== null)

  return {
    amViolations,
    legacyViolations,
    keywords: [...amazonKeywords, ...walmartKeywords],
    productStatusHistory: buildProductStatusHistoryRows(amViolations),
  }
}

function flattenBatch<RowType extends object>(rows: RowType[], columns: Array<keyof RowType>) {
  return rows.flatMap((row) => columns.map((column) => row[column] ?? null))
}

async function batchInsert<RowType extends object>(
  pool: Pool,
  tableName: string,
  columns: Array<keyof RowType>,
  rows: RowType[],
  options?: {
    batchSize?: number
    onConflict?: string
  },
) {
  if (rows.length === 0) {
    return
  }

  const batchSize = options?.batchSize ?? BATCH_SIZE
  const quotedColumns = columns.map((column) => quoteIdentifier(String(column))).join(", ")

  for (let offset = 0; offset < rows.length; offset += batchSize) {
    const batch = rows.slice(offset, offset + batchSize)
    const placeholders = batch
      .map((_, rowIndex) => {
        const baseIndex = rowIndex * columns.length
        const rowPlaceholders = columns.map((__, columnIndex) => `$${baseIndex + columnIndex + 1}`).join(", ")
        return `(${rowPlaceholders})`
      })
      .join(", ")

    const sql = [
      `INSERT INTO ${quoteIdentifier(tableName)} (${quotedColumns})`,
      `VALUES ${placeholders}`,
      options?.onConflict ?? "",
    ]
      .filter(Boolean)
      .join(" ")

    await pool.query(sql, flattenBatch(batch, columns))
  }
}

async function getTableCounts(pool: Pool, tables: string[]) {
  const counts: Record<string, number> = {}

  for (const table of tables) {
    const result = await pool.query<{ count: string }>(`SELECT COUNT(*)::text AS count FROM ${quoteIdentifier(table)}`)
    counts[table] = Number.parseInt(result.rows[0]?.count ?? "0", 10)
  }

  return counts
}

async function runMigration() {
  const dryRun = process.argv.includes("--dry-run")
  const sourceData = await loadSourceData()

  console.log("[db:migrate] Parsed source files:")
  console.table({
    am_violations: sourceData.amViolations.length,
    legacy_violations: sourceData.legacyViolations.length,
    keywords: sourceData.keywords.length,
    product_status_history: sourceData.productStatusHistory.length,
  })

  if (dryRun) {
    console.log("[db:migrate] Dry run complete. No database changes were made.")
    return
  }

  const pool = await getPool()
  let transactionStarted = false

  try {
    const createTablesSql = await readFile(CREATE_TABLES_SQL_PATH, "utf8")
    await pool.query(createTablesSql)

    await pool.query("BEGIN")
    transactionStarted = true

    await batchInsert<AMViolationRecord>(
      pool,
      "am_violations",
      [
        "org_id",
        "org_name",
        "platform",
        "region",
        "period",
        "suspect_product_code",
        "suspect_title",
        "suspect_brand",
        "suspect_all_images",
        "suspect_bullet_points",
        "suspect_a_plus",
        "suspect_description",
        "suspect_category",
        "suspect_rating",
        "suspect_review_count",
        "suspect_url",
        "reseller_url",
        "product_code",
        "suspect_reseller_name",
        "lost_sales",
        "master_title",
        "master_brand",
        "master_all_images",
        "master_bullet_points",
        "master_a_plus",
        "master_description",
        "master_category",
        "master_rating",
        "master_review_count",
        "master_type",
        "violation_type",
        "pc_category",
        "pc_brand",
        "rt_team_status",
        "rt_team_member",
        "comment",
        "product_status",
        "product_status_date",
      ],
      sourceData.amViolations,
    )

    await batchInsert<LegacyViolationRecord>(
      pool,
      "legacy_violations",
      [
        "org_name",
        "suspect_product_code",
        "suspect_image",
        "suspect_url",
        "suspect_title",
        "suspect_brand",
        "top_5_masters",
        "master_product_code_1",
        "master_title_1",
        "master_brand_1",
        "master_image_1",
        "master_product_code_2",
        "master_title_2",
        "master_brand_2",
        "master_image_2",
        "master_product_code_3",
        "master_title_3",
        "master_brand_3",
        "master_image_3",
        "master_product_code_4",
        "master_title_4",
        "master_brand_4",
        "master_image_4",
        "master_product_code_5",
        "master_title_5",
        "master_brand_5",
        "master_image_5",
      ],
      sourceData.legacyViolations,
    )

    await batchInsert<KeywordRecord>(
      pool,
      "keywords",
      ["keyword", "client_name", "org_id", "org_name", "number_of_pages", "region", "platform", "period"],
      sourceData.keywords,
    )

    await batchInsert<ProductStatusHistoryRecord>(
      pool,
      "product_status_history",
      ["suspect_product_code", "status", "observed_date"],
      sourceData.productStatusHistory,
      {
        onConflict: "ON CONFLICT (suspect_product_code, observed_date) DO NOTHING",
      },
    )

    await pool.query("COMMIT")

    console.log("[db:migrate] Row counts after migration:")
    console.table(
      await getTableCounts(pool, [
        "am_violations",
        "legacy_violations",
        "keywords",
        "product_status_history",
      ]),
    )
  } catch (error) {
    if (transactionStarted) {
      await pool.query("ROLLBACK")
    }
    throw error
  } finally {
    await closePool()
  }
}

runMigration().catch((error) => {
  console.error("[db:migrate] Migration failed:", error)
  process.exitCode = 1
})
