import { closePool, query } from "../lib/db"

const databaseName = process.argv[2]?.trim()

if (!databaseName) {
  console.error("Usage: tsx scripts/create-database.ts <database_name>")
  process.exit(1)
}

function quoteIdentifier(identifier: string) {
  return `"${identifier.replace(/"/g, "\"\"")}"`
}

async function main() {
  const existing = await query<{ present: boolean }>(
    "select exists(select 1 from pg_database where datname = $1) as present",
    [databaseName],
  )

  if (existing.rows[0]?.present) {
    console.log(JSON.stringify({ database: databaseName, created: false, reason: "already_exists" }, null, 2))
    await closePool()
    return
  }

  await query(`create database ${quoteIdentifier(databaseName)}`)
  console.log(JSON.stringify({ database: databaseName, created: true }, null, 2))
  await closePool()
}

main().catch(async (error) => {
  console.error(error)
  await closePool().catch(() => undefined)
  process.exit(1)
})
