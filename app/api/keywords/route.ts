import { NextResponse } from "next/server"

import { asNullableInteger, asNullableString, jsonError, parseRequestJson } from "@/lib/api-utils"
import { query } from "@/lib/db"
import type { KeywordRecord } from "@/lib/db-types"

type KeywordResultRow = {
  keyword: string
  platform: string | null
}

type KeywordMutationRow = Pick<KeywordRecord, "id" | "keyword" | "org_name" | "platform" | "region">

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url)
  const orgName = asNullableString(searchParams.get("org_name"))

  if (!orgName) {
    return jsonError("Missing required query parameter: org_name", 400)
  }

  try {
    const result = await query<KeywordResultRow>(
      `
        select keyword, platform
        from keywords
        where lower(org_name) = lower($1)
        order by platform, keyword
      `,
      [orgName],
    )

    return NextResponse.json(result.rows)
  } catch (error) {
    console.error("[api/keywords] GET failed:", error)
    return jsonError("Failed to load keywords.")
  }
}

export async function POST(request: Request) {
  try {
    const body = await parseRequestJson(request)
    const keyword = asNullableString(body.keyword)
    const orgName = asNullableString(body.orgName ?? body.org_name)
    const platform = asNullableString(body.platform)
    const region = asNullableString(body.region)
    const clientName = asNullableString(body.clientName ?? body.client_name)
    const orgId = asNullableString(body.orgId ?? body.org_id)
    const period = asNullableString(body.period)
    const numberOfPages = asNullableInteger(body.numberOfPages ?? body.number_of_pages)

    if (!keyword || !orgName || !platform) {
      return jsonError("keyword, orgName, and platform are required.", 400)
    }

    const result = await query<KeywordMutationRow>(
      `
        insert into keywords (
          keyword,
          client_name,
          org_id,
          org_name,
          number_of_pages,
          region,
          platform,
          period
        )
        select $1, $2, $3, $4, $5, $6, $7, $8
        where not exists (
          select 1
          from keywords
          where lower(org_name) = lower($4)
            and lower(keyword) = lower($1)
            and coalesce(lower(platform), '') = coalesce(lower($7), '')
            and coalesce(lower(region), '') = coalesce(lower($6), '')
        )
        returning id, keyword, org_name, platform, region
      `,
      [keyword, clientName, orgId, orgName, numberOfPages, region, platform, period],
    )

    return NextResponse.json({
      inserted: (result.rowCount ?? 0) > 0,
      row: result.rows[0] ?? null,
    })
  } catch (error) {
    console.error("[api/keywords] POST failed:", error)
    return jsonError("Failed to save keyword.", 500, error instanceof Error ? error.message : undefined)
  }
}

export async function DELETE(request: Request) {
  try {
    const body = await parseRequestJson(request)
    const keyword = asNullableString(body.keyword)
    const orgName = asNullableString(body.orgName ?? body.org_name)
    const platform = asNullableString(body.platform)
    const region = asNullableString(body.region)

    if (!keyword || !orgName || !platform) {
      return jsonError("keyword, orgName, and platform are required.", 400)
    }

    const result = await query(
      `
        delete from keywords
        where lower(org_name) = lower($1)
          and lower(keyword) = lower($2)
          and coalesce(lower(platform), '') = coalesce(lower($3), '')
          and coalesce(lower(region), '') = coalesce(lower($4), '')
      `,
      [orgName, keyword, platform, region],
    )

    return NextResponse.json({
      deleted: result.rowCount ?? 0,
    })
  } catch (error) {
    console.error("[api/keywords] DELETE failed:", error)
    return jsonError("Failed to delete keyword.", 500, error instanceof Error ? error.message : undefined)
  }
}
