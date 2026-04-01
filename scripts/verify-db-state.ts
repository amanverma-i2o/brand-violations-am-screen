import { DB_SCHEMA_NAME, closePool, query } from "../lib/db"

const TABLE_NAMES = [
  "am_violations",
  "legacy_violations",
  "keywords",
  "case_data",
  "user_selections",
  "note_history",
  "brand_violation_enforcement_queue",
  "product_status_history",
] as const

async function main() {
  const databaseResult = await query<{ current_database: string; search_path: string }>(
    "select current_database() as current_database, current_setting('search_path') as search_path",
  )

  const tablesResult = await query<{ table_name: string }>(
    `
    select table_name
    from information_schema.tables
    where table_schema = $1
      and table_name = any($2::text[])
    order by table_name
  `,
    [DB_SCHEMA_NAME, TABLE_NAMES],
  )

  const counts = Object.fromEntries(
    await Promise.all(
      TABLE_NAMES.map(async (tableName) => {
        const countResult = await query<{ count: string }>(`select count(*)::text as count from "${DB_SCHEMA_NAME}"."${tableName}"`)
        return [tableName, Number.parseInt(countResult.rows[0]?.count ?? "0", 10)]
      }),
    ),
  )

  console.log(
    JSON.stringify(
      {
        currentDatabase: databaseResult.rows[0]?.current_database ?? null,
        searchPath: databaseResult.rows[0]?.search_path ?? null,
        schema: DB_SCHEMA_NAME,
        tables: tablesResult.rows.map((row) => row.table_name),
        tableCount: tablesResult.rows.length,
        counts,
      },
      null,
      2,
    ),
  )

  await closePool()
}

main().catch(async (error) => {
  console.error(error)
  await closePool().catch(() => undefined)
  process.exit(1)
})
