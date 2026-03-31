import { NextResponse } from "next/server"

import { mapUserSelectionRecord } from "@/lib/api-mappers"
import {
  asBoolean,
  asNullableInteger,
  asNullableString,
  asStringArray,
  decodeRouteParam,
  jsonError,
  parseRequestJson,
} from "@/lib/api-utils"
import { query } from "@/lib/db"
import type { UserSelectionRecord } from "@/lib/db-types"

type RouteContext = {
  params: Promise<{ suspect_product_code: string }>
}

export async function PUT(request: Request, context: RouteContext) {
  const { suspect_product_code } = await context.params
  const suspectProductCode = decodeRouteParam(suspect_product_code)

  try {
    const body = await parseRequestJson(request)

    const result = await query<UserSelectionRecord>(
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
        returning *
      `,
      [
        suspectProductCode,
        asStringArray(body.violationTypes ?? body.violation_types),
        asBoolean(body.wrongMaster ?? body.wrong_master),
        asNullableInteger(body.masterRank ?? body.master_rank),
        asBoolean(body.actionTaken ?? body.action_taken),
        asNullableString(body.customMasterUrl ?? body.custom_master_url),
        asBoolean(body.partialMatch ?? body.partial_match),
      ],
    )

    return NextResponse.json({
      suspect_product_code: suspectProductCode,
      data: mapUserSelectionRecord(result.rows[0]),
    })
  } catch (error) {
    console.error("[api/user-selections/[suspect_product_code]] PUT failed:", error)
    return jsonError("Failed to save user selection.", 500, error instanceof Error ? error.message : undefined)
  }
}
