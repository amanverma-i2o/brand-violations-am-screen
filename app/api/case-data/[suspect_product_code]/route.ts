import { NextResponse } from "next/server"

import { mapCaseDataRecord } from "@/lib/api-mappers"
import {
  asNullableString,
  asStringArray,
  decodeRouteParam,
  jsonError,
  parseRequestJson,
} from "@/lib/api-utils"
import { query } from "@/lib/db"
import type { CaseDataRecord } from "@/lib/db-types"

type RouteContext = {
  params: Promise<{ suspect_product_code: string }>
}

export async function PUT(request: Request, context: RouteContext) {
  const { suspect_product_code } = await context.params
  const suspectProductCode = decodeRouteParam(suspect_product_code)

  try {
    const body = await parseRequestJson(request)

    const result = await query<CaseDataRecord>(
      `
        insert into case_data (
          suspect_product_code,
          case_status,
          case_id,
          infringement_types,
          trademark_number,
          complaint_verbiage,
          case_notes,
          status,
          violation_types,
          master_product_url
        )
        values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
        on conflict (suspect_product_code) do update
        set
          case_status = excluded.case_status,
          case_id = excluded.case_id,
          infringement_types = excluded.infringement_types,
          trademark_number = excluded.trademark_number,
          complaint_verbiage = excluded.complaint_verbiage,
          case_notes = excluded.case_notes,
          status = excluded.status,
          violation_types = excluded.violation_types,
          master_product_url = excluded.master_product_url
        returning *
      `,
      [
        suspectProductCode,
        asNullableString(body.caseStatus ?? body.case_status),
        asNullableString(body.caseId ?? body.case_id),
        asStringArray(body.infringementTypes ?? body.infringement_types),
        asNullableString(body.trademarkNumber ?? body.trademark_number),
        asNullableString(body.complaintVerbiage ?? body.complaint_verbiage),
        asNullableString(body.caseNotes ?? body.case_notes),
        asNullableString(body.status),
        asStringArray(body.violationTypes ?? body.violation_types),
        asNullableString(body.masterProductUrl ?? body.master_product_url),
      ],
    )

    return NextResponse.json({
      suspect_product_code: suspectProductCode,
      data: mapCaseDataRecord(result.rows[0]),
    })
  } catch (error) {
    console.error("[api/case-data/[suspect_product_code]] PUT failed:", error)
    return jsonError("Failed to save case data.", 500, error instanceof Error ? error.message : undefined)
  }
}
