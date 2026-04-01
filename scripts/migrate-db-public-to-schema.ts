import { readFile } from "node:fs/promises"
import path from "node:path"
import { fileURLToPath } from "node:url"

import type { Pool, PoolClient } from "pg"

import {
  DB_SCHEMA_NAME,
  closePool,
  connectWithDatabaseConfig,
  getDatabaseConfig,
  quoteIdentifier,
} from "../lib/db"

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const projectRoot = path.resolve(__dirname, "..")
const CREATE_TABLES_SQL_PATH = path.join(projectRoot, "scripts", "create-tables.sql")
const SOURCE_DATABASE_NAME = "i2oretail_dev"

const TABLE_MAPPINGS = [
  { sourceTable: "am_violations", targetTable: "am_violations" },
  { sourceTable: "legacy_violations", targetTable: "legacy_violations" },
  { sourceTable: "keywords", targetTable: "keywords" },
  { sourceTable: "case_data", targetTable: "case_data" },
  { sourceTable: "user_selections", targetTable: "user_selections" },
  { sourceTable: "note_history", targetTable: "note_history" },
  {
    sourceTable: "enforcement_queue",
    targetTable: "brand_violation_enforcement_queue",
    allowMergeIntoPopulatedTarget: true,
  },
  { sourceTable: "product_status_history", targetTable: "product_status_history" },
] as const

const SEQUENCES = [
  { table: "am_violations", column: "id" },
  { table: "legacy_violations", column: "id" },
  { table: "keywords", column: "id" },
  { table: "note_history", column: "id" },
  { table: "brand_violation_enforcement_queue", column: "id" },
  { table: "product_status_history", column: "id" },
] as const

const INSERT_BATCH_SIZE = 200

type SourceTableName = (typeof TABLE_MAPPINGS)[number]["sourceTable"]
type TargetTableName = (typeof TABLE_MAPPINGS)[number]["targetTable"]

type ActiveConnection = Awaited<ReturnType<typeof connectWithDatabaseConfig>>

function qualifiedTable(schemaName: string, tableName: string) {
  return `${quoteIdentifier(schemaName)}.${quoteIdentifier(tableName)}`
}

async function getConfigForDatabase(databaseName?: string | null) {
  const previous = process.env.DB_DATABASE_NAME

  if (databaseName) {
    process.env.DB_DATABASE_NAME = databaseName
  } else {
    delete process.env.DB_DATABASE_NAME
  }

  try {
    return await getDatabaseConfig()
  } finally {
    if (previous === undefined) {
      delete process.env.DB_DATABASE_NAME
    } else {
      process.env.DB_DATABASE_NAME = previous
    }
  }
}

async function connectToDatabase(databaseName?: string | null) {
  const config = await getConfigForDatabase(databaseName)
  return connectWithDatabaseConfig(config)
}

async function getCurrentDatabase(pool: Pool) {
  const result = await pool.query<{ current_database: string }>("select current_database() as current_database")
  return result.rows[0]?.current_database ?? null
}

async function getTableCount(pool: Pool, schemaName: string, tableName: string) {
  const result = await pool.query<{ count: string }>(
    `select count(*)::text as count from ${qualifiedTable(schemaName, tableName)}`,
  )
  return Number.parseInt(result.rows[0]?.count ?? "0", 10)
}

async function loadRows(pool: Pool, schemaName: string, tableName: string) {
  const result = await pool.query<Record<string, unknown>>(`select * from ${qualifiedTable(schemaName, tableName)}`)
  return result.rows
}

async function truncateTargetTables(client: PoolClient) {
  for (const { targetTable } of [...TABLE_MAPPINGS].reverse()) {
    await client.query(`truncate table ${qualifiedTable(DB_SCHEMA_NAME, targetTable)} restart identity cascade`)
  }
}

async function insertRows(client: PoolClient, targetTableName: string, rows: Array<Record<string, unknown>>) {
  if (rows.length === 0) return

  const columns = Object.keys(rows[0])
  const quotedColumns = columns.map((column) => quoteIdentifier(column)).join(", ")

  for (let offset = 0; offset < rows.length; offset += INSERT_BATCH_SIZE) {
    const batch = rows.slice(offset, offset + INSERT_BATCH_SIZE)
    const values = batch.flatMap((row) => columns.map((column) => row[column] ?? null))
    const placeholders = batch
      .map((_, rowIndex) => {
        const base = rowIndex * columns.length
        return `(${columns.map((__, columnIndex) => `$${base + columnIndex + 1}`).join(", ")})`
      })
      .join(", ")

    await client.query(
      `insert into ${qualifiedTable(DB_SCHEMA_NAME, targetTableName)} (${quotedColumns}) values ${placeholders}`,
      values,
    )
  }
}

async function mergeEnforcementQueueRows(client: PoolClient, targetTableName: string, rows: Array<Record<string, unknown>>) {
  if (rows.length === 0) return

  const columns = [
    "suspect_product_code",
    "reseller_name",
    "platform",
    "region",
    "product_code",
    "status",
    "submitted_by",
    "submitted_at",
  ] as const

  const quotedColumns = columns.map((column) => quoteIdentifier(column)).join(", ")

  for (let offset = 0; offset < rows.length; offset += INSERT_BATCH_SIZE) {
    const batch = rows.slice(offset, offset + INSERT_BATCH_SIZE)
    const values = batch.flatMap((row) => columns.map((column) => row[column] ?? null))
    const placeholders = batch
      .map((_, rowIndex) => {
        const base = rowIndex * columns.length
        return `(${columns.map((__, columnIndex) => `$${base + columnIndex + 1}`).join(", ")})`
      })
      .join(", ")

    await client.query(
      `
        insert into ${qualifiedTable(DB_SCHEMA_NAME, targetTableName)} (${quotedColumns})
        values ${placeholders}
        on conflict (suspect_product_code, reseller_name) do nothing
      `,
      values,
    )
  }
}

async function resetSequences(client: PoolClient) {
  for (const { table, column } of SEQUENCES) {
    const sequenceName = `${DB_SCHEMA_NAME}.${table}_${column}_seq`
    await client.query(
      `
        select setval(
          $1,
          coalesce((select max(${quoteIdentifier(column)}) from ${qualifiedTable(DB_SCHEMA_NAME, table)}), 1),
          (select exists(select 1 from ${qualifiedTable(DB_SCHEMA_NAME, table)}))
        )
      `,
      [sequenceName],
    )
  }
}

async function main() {
  const force = process.argv.includes("--force")
  const sourceConnection = await connectToDatabase(SOURCE_DATABASE_NAME)
  const targetConnection = await connectToDatabase(null)

  try {
    const sourceDatabase = await getCurrentDatabase(sourceConnection.pool)
    const targetDatabase = await getCurrentDatabase(targetConnection.pool)

    const createTablesSql = await readFile(CREATE_TABLES_SQL_PATH, "utf8")
    await targetConnection.pool.query(createTablesSql)

    const sourceCounts = Object.fromEntries(
      await Promise.all(
        TABLE_MAPPINGS.map(async ({ sourceTable, targetTable }) => [
          targetTable,
          await getTableCount(sourceConnection.pool, "public", sourceTable),
        ]),
      ),
    ) as Record<TargetTableName, number>

    const targetCounts = Object.fromEntries(
      await Promise.all(
        TABLE_MAPPINGS.map(async ({ targetTable }) => [
          targetTable,
          await getTableCount(targetConnection.pool, DB_SCHEMA_NAME, targetTable),
        ]),
      ),
    ) as Record<TargetTableName, number>

    const nonEmptyTargetTables = TABLE_MAPPINGS.filter(({ targetTable }) => targetCounts[targetTable] > 0)
    const unexpectedPopulatedTables = nonEmptyTargetTables
      .filter(({ allowMergeIntoPopulatedTarget }) => !allowMergeIntoPopulatedTarget)
      .map(({ targetTable }) => targetTable)

    if (unexpectedPopulatedTables.length > 0 && !force) {
      throw new Error(
        `Target schema ${DB_SCHEMA_NAME} in database ${targetDatabase} already contains data in: ${unexpectedPopulatedTables.join(", ")}. Re-run with --force to replace its table contents.`,
      )
    }

    const client = await targetConnection.pool.connect()
    try {
      await client.query("begin")

      if (force) {
        await truncateTargetTables(client)
      }

      for (const { sourceTable, targetTable, allowMergeIntoPopulatedTarget } of TABLE_MAPPINGS) {
        const rows = await loadRows(sourceConnection.pool, "public", sourceTable)

        if (force || targetCounts[targetTable] === 0) {
          await insertRows(client, targetTable, rows)
          continue
        }

        if (allowMergeIntoPopulatedTarget) {
          await mergeEnforcementQueueRows(client, targetTable, rows)
        }
      }

      await resetSequences(client)
      await client.query("commit")
    } catch (error) {
      await client.query("rollback").catch(() => undefined)
      throw error
    } finally {
      client.release()
    }

    const finalCounts = Object.fromEntries(
      await Promise.all(
        TABLE_MAPPINGS.map(async ({ targetTable }) => [
          targetTable,
          await getTableCount(targetConnection.pool, DB_SCHEMA_NAME, targetTable),
        ]),
      ),
    ) as Record<TargetTableName, number>

    console.log(
      JSON.stringify(
        {
          sourceDatabase,
          sourceSchema: "public",
          targetDatabase,
          targetSchema: DB_SCHEMA_NAME,
          sourceCounts,
          targetCountsBefore: targetCounts,
          targetCountsAfter: finalCounts,
        },
        null,
        2,
      ),
    )
  } finally {
    await Promise.all([
      sourceConnection.pool.end().catch(() => undefined),
      targetConnection.pool.end().catch(() => undefined),
    ])
    sourceConnection.connector?.close()
    targetConnection.connector?.close()
    await closePool().catch(() => undefined)
  }
}

main().catch(async (error) => {
  console.error("[db:schema-migrate] Failed:", error)
  await closePool().catch(() => undefined)
  process.exit(1)
})
