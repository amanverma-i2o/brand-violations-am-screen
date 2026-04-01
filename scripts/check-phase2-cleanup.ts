import { closePool, query } from "../lib/db"

async function main() {
  const testPrefix = "PHASE2-TEST-%"
  const result = await query<{
    case_data_count: string
    user_selection_count: string
    note_history_count: string
    enforcement_count: string
  }>(
    `
      select
        (select count(*)::text from case_data where suspect_product_code like $1) as case_data_count,
        (select count(*)::text from user_selections where suspect_product_code like $1) as user_selection_count,
        (select count(*)::text from note_history where suspect_product_code like $1) as note_history_count,
        (select count(*)::text from brand_violation_enforcement_queue where suspect_product_code like $1) as enforcement_count
    `,
    [testPrefix],
  )

  console.log(JSON.stringify(result.rows[0], null, 2))
  await closePool()
}

main().catch(async (error) => {
  console.error(error)
  await closePool().catch(() => undefined)
  process.exit(1)
})
