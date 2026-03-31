import { NextResponse } from "next/server"

import { mapViolationRow } from "@/lib/api-mappers"
import { decodeRouteParam, jsonError } from "@/lib/api-utils"
import { query } from "@/lib/db"
import type { AMViolationRecord } from "@/lib/db-types"

type RouteContext = {
  params: Promise<{ suspect_product_code: string }>
}

type ViolationRow = AMViolationRecord & {
  details_loaded?: boolean
  product_status_history: Array<{ status: string; date: string }> | null
}

export async function GET(_request: Request, context: RouteContext) {
  const { suspect_product_code } = await context.params
  const suspectProductCode = decodeRouteParam(suspect_product_code)

  try {
    const result = await query<ViolationRow>(
      `
        select
          av.*,
          to_char(av.product_status_date, 'YYYY-MM-DD') as product_status_date,
          true as details_loaded,
          coalesce(
            (
              select json_agg(
                json_build_object(
                  'status', psh.status,
                  'date', to_char(psh.observed_date, 'YYYY-MM-DD')
                )
                order by psh.observed_date
              )
              from product_status_history psh
              where psh.suspect_product_code = av.suspect_product_code
            ),
            '[]'::json
          ) as product_status_history
        from am_violations av
        where av.suspect_product_code = $1
        limit 1
      `,
      [suspectProductCode],
    )

    if (result.rows.length === 0) {
      return jsonError("Violation not found.", 404)
    }

    return NextResponse.json(mapViolationRow(result.rows[0]))
  } catch (error) {
    console.error("[api/violations/[suspect_product_code]] GET failed:", error)
    return jsonError("Failed to load violation detail.")
  }
}
