import { NextResponse } from "next/server"

import { mapEnforcementRow } from "@/lib/api-mappers"
import { asNullableString, jsonError, parseRequestJson } from "@/lib/api-utils"
import { query } from "@/lib/db"
import type { EnforcementQueueRecord } from "@/lib/db-types"

type EnforcementRow = EnforcementQueueRecord & {
  submitted_at?: string
}

export async function GET() {
  try {
    const result = await query<EnforcementRow>(`
      select distinct on (suspect_product_code)
        id,
        suspect_product_code,
        reseller_name,
        platform,
        region,
        product_code,
        status,
        submitted_by,
        submitted_at
      from enforcement_queue
      order by suspect_product_code, submitted_at desc, id desc
    `)

    const payload = Object.fromEntries(
      result.rows.map((row) => [row.suspect_product_code, mapEnforcementRow(row)]),
    )

    return NextResponse.json(payload)
  } catch (error) {
    console.error("[api/enforcement] GET failed:", error)
    return jsonError("Failed to load enforcement queue.")
  }
}

export async function POST(request: Request) {
  try {
    const body = await parseRequestJson(request)
    const suspectProductCode = asNullableString(body.suspectProductCode ?? body.suspect_product_code)
    const resellerName = asNullableString(body.resellerName ?? body.reseller_name)

    if (!suspectProductCode || !resellerName) {
      return jsonError("suspectProductCode and resellerName are required.", 400)
    }

    const result = await query<EnforcementRow>(
      `
        insert into enforcement_queue (
          suspect_product_code,
          reseller_name,
          platform,
          region,
          product_code,
          status,
          submitted_by,
          submitted_at
        )
        values ($1, $2, $3, $4, $5, 'pending', $6, now())
        on conflict (suspect_product_code, reseller_name) do update
        set
          platform = excluded.platform,
          region = excluded.region,
          product_code = excluded.product_code,
          status = 'pending',
          submitted_by = excluded.submitted_by,
          submitted_at = now()
        returning *
      `,
      [
        suspectProductCode,
        resellerName,
        asNullableString(body.platform),
        asNullableString(body.region),
        asNullableString(body.productCode ?? body.product_code),
        asNullableString(body.submittedBy ?? body.submitted_by),
      ],
    )

    return NextResponse.json({
      suspect_product_code: suspectProductCode,
      data: mapEnforcementRow(result.rows[0]),
    })
  } catch (error) {
    console.error("[api/enforcement] POST failed:", error)
    return jsonError("Failed to submit enforcement request.", 500, error instanceof Error ? error.message : undefined)
  }
}
