import { closePool, query } from "../lib/db"

async function main() {
  const databaseResult = await query<{ current_database: string }>(
    "select current_database() as current_database",
  )

  const tablesResult = await query<{ table_name: string }>(`
    select table_name
    from information_schema.tables
    where table_schema = 'public'
      and table_name in (
        'am_violations',
        'legacy_violations',
        'keywords',
        'case_data',
        'user_selections',
        'note_history',
        'enforcement_queue',
        'product_status_history'
      )
    order by table_name
  `)

  console.log(
    JSON.stringify(
      {
        currentDatabase: databaseResult.rows[0]?.current_database ?? null,
        tables: tablesResult.rows.map((row) => row.table_name),
        tableCount: tablesResult.rows.length,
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
