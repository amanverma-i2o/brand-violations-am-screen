import { NextResponse } from "next/server"

import { jsonError } from "@/lib/api-utils"
import { query } from "@/lib/db"
import type { LegacyViolationRecord } from "@/lib/db-types"

export async function GET() {
  try {
    const result = await query<LegacyViolationRecord>(`
      select *
      from legacy_violations
      order by id
    `)

    return NextResponse.json(result.rows)
  } catch (error) {
    console.error("[api/legacy-violations] GET failed:", error)
    return jsonError("Failed to load legacy violations.")
  }
}
