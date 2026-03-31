import { NextResponse } from "next/server"
import type { PoolClient } from "pg"

import { mapUserSelectionRecord } from "@/lib/api-mappers"
import {
  asBoolean,
  asNullableInteger,
  asNullableString,
  asStringArray,
  jsonError,
  parseRequestJson,
} from "@/lib/api-utils"
import { getPool, query } from "@/lib/db"
import type { UserSelection, UserSelectionRecord } from "@/lib/db-types"

type SelectionEntry = [string, UserSelection]

function normalizeBulkSelections(body: unknown): SelectionEntry[] {
  if (!body || typeof body !== "object") {
    return []
  }

  const record = body as Record<string, unknown>
  const source =
    record.selections && typeof record.selections === "object" && !Array.isArray(record.selections)
      ? (record.selections as Record<string, unknown>)
      : record

  return Object.entries(source)
    .filter(([, value]) => value && typeof value === "object" && !Array.isArray(value))
    .map(([suspectProductCode, value]) => [suspectProductCode, value as UserSelection])
}

function selectionParams(suspectProductCode: string, selection: UserSelection) {
  return [
    suspectProductCode,
    asStringArray(selection.violationTypes),
    asBoolean(selection.wrongMaster),
    asNullableInteger(selection.masterRank),
    asBoolean(selection.actionTaken),
    asNullableString(selection.customMasterUrl),
    asBoolean(selection.partialMatch),
  ]
}

export async function GET() {
  try {
    const result = await query<UserSelectionRecord>(`
      select *
      from user_selections
      order by suspect_product_code
    `)

    const payload = Object.fromEntries(
      result.rows.map((row) => [row.suspect_product_code, mapUserSelectionRecord(row)]),
    )

    return NextResponse.json(payload)
  } catch (error) {
    console.error("[api/user-selections] GET failed:", error)
    return jsonError("Failed to load user selections.")
  }
}

export async function PUT(request: Request) {
  let client: PoolClient | null = null

  try {
    const body = await parseRequestJson(request)
    const entries = normalizeBulkSelections(body)

    client = await (await getPool()).connect()
    await client.query("begin")

    for (const [suspectProductCode, selection] of entries) {
      await client.query(
        `
          insert into user_selections (
            suspect_product_code,
            violation_types,
            wrong_master,
            master_rank,
            action_taken,
            custom_master_url,
            partial_match
          )
          values ($1, $2, $3, $4, $5, $6, $7)
          on conflict (suspect_product_code) do update
          set
            violation_types = excluded.violation_types,
            wrong_master = excluded.wrong_master,
            master_rank = excluded.master_rank,
            action_taken = excluded.action_taken,
            custom_master_url = excluded.custom_master_url,
            partial_match = excluded.partial_match
        `,
        selectionParams(suspectProductCode, selection),
      )
    }

    await client.query("commit")

    return NextResponse.json({
      updated: entries.length,
    })
  } catch (error) {
    if (client) {
      await client.query("rollback").catch(() => undefined)
    }

    console.error("[api/user-selections] PUT failed:", error)
    return jsonError("Failed to save user selections.", 500, error instanceof Error ? error.message : undefined)
  } finally {
    client?.release()
  }
}
