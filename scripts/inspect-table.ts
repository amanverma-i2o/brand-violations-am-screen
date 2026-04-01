import { closePool, query } from "../lib/db"

async function main() {
  const tableName = process.argv[2]
  const schemaName = process.argv[3] ?? process.env.DB_SCHEMA_NAME ?? "i2oretail_dev"

  if (!tableName) {
    throw new Error("Usage: tsx scripts/inspect-table.ts <table_name> [schema_name]")
  }

  const databaseResult = await query<{ current_database: string; search_path: string }>(
    "select current_database() as current_database, current_setting('search_path') as search_path",
  )

  const columnsResult = await query<{
    column_name: string
    data_type: string
    is_nullable: string
    column_default: string | null
  }>(
    `
      select column_name, data_type, is_nullable, column_default
      from information_schema.columns
      where table_schema = $1
        and table_name = $2
      order by ordinal_position
    `,
    [schemaName, tableName],
  )

  console.log(
    JSON.stringify(
      {
        currentDatabase: databaseResult.rows[0]?.current_database ?? null,
        searchPath: databaseResult.rows[0]?.search_path ?? null,
        schema: schemaName,
        table: tableName,
        columns: columnsResult.rows,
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
