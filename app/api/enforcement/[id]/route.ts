import { NextResponse } from "next/server"

import { mapEnforcementRow } from "@/lib/api-mappers"
import { asNullableString, decodeRouteParam, jsonError, parseRequestJson } from "@/lib/api-utils"
import { query } from "@/lib/db"
import { ENFORCEMENT_WORKFLOW_STATUSES } from "@/lib/db-types"
import type { EnforcementQueueRecord } from "@/lib/db-types"

type RouteContext = {
  params: Promise<{ id: string }>
}

type EnforcementRow = EnforcementQueueRecord & {
  submitted_at?: string
}

export async function PATCH(request: Request, context: RouteContext) {
  const { id } = await context.params
  const recordId = Number.parseInt(decodeRouteParam(id), 10)

  if (!Number.isFinite(recordId)) {
    return jsonError("Invalid enforcement id.", 400)
  }

  try {
    const body = await parseRequestJson(request)
    const status = asNullableString(body.status)

    if (!status) {
      return jsonError("status is required.", 400)
    }

    if (!(ENFORCEMENT_WORKFLOW_STATUSES as readonly string[]).includes(status)) {
      return jsonError(`Invalid status. Must be one of: ${ENFORCEMENT_WORKFLOW_STATUSES.join(", ")}`, 400)
    }

    const result = await query<EnforcementRow>(
      `
        update brand_violation_enforcement_queue
        set status = $1
        where id = $2
        returning *
      `,
      [status, recordId],
    )

    if (result.rows.length === 0) {
      return jsonError("Enforcement record not found.", 404)
    }

    return NextResponse.json({
      id: recordId,
      data: mapEnforcementRow(result.rows[0]),
    })
  } catch (error) {
    console.error("[api/enforcement/[id]] PATCH failed:", error)
    return jsonError("Failed to update enforcement status.", 500)
  }
}
