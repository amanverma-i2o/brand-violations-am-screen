import { NextResponse } from "next/server"

import { mapCaseDataRecord } from "@/lib/api-mappers"
import { jsonError } from "@/lib/api-utils"
import { query } from "@/lib/db"
import type { CaseDataRecord } from "@/lib/db-types"

export async function GET() {
  try {
    const result = await query<CaseDataRecord>(`
      select *
      from case_data
      order by suspect_product_code
    `)

    const payload = Object.fromEntries(
      result.rows.map((row) => [row.suspect_product_code, mapCaseDataRecord(row)]),
    )

    return NextResponse.json(payload)
  } catch (error) {
    console.error("[api/case-data] GET failed:", error)
    return jsonError("Failed to load case data.")
  }
}
