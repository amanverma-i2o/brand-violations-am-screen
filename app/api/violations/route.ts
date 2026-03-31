import { NextResponse } from "next/server"

import { mapViolationRow } from "@/lib/api-mappers"
import { jsonError } from "@/lib/api-utils"
import { query } from "@/lib/db"
import type { AMViolationRecord } from "@/lib/db-types"

type ViolationRow = AMViolationRecord & {
  product_status_history: Array<{ status: string; date: string }> | null
}

export async function GET() {
  try {
    const result = await query<ViolationRow>(`
      select
        av.id,
        av.org_id,
        av.org_name,
        av.platform,
        av.region,
        av.period,
        av.suspect_product_code,
        av.suspect_title,
        av.suspect_brand,
        av.suspect_all_images,
        ''::text as suspect_bullet_points,
        ''::text as suspect_a_plus,
        ''::text as suspect_description,
        av.suspect_category,
        av.suspect_rating,
        av.suspect_review_count,
        av.suspect_url,
        av.reseller_url,
        av.product_code,
        av.suspect_reseller_name,
        av.lost_sales,
        av.master_title,
        av.master_brand,
        ''::text as master_all_images,
        ''::text as master_bullet_points,
        ''::text as master_a_plus,
        ''::text as master_description,
        ''::text as master_category,
        ''::text as master_rating,
        ''::text as master_review_count,
        av.master_type,
        av.violation_type,
        av.pc_category,
        av.pc_brand,
        av.rt_team_status,
        av.rt_team_member,
        av.comment,
        to_char(av.product_status_date, 'YYYY-MM-DD') as product_status_date,
        false as details_loaded,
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
      order by av.id
    `)

    return NextResponse.json(result.rows.map(mapViolationRow))
  } catch (error) {
    console.error("[api/violations] GET failed:", error)
    return jsonError("Failed to load violations.")
  }
}
