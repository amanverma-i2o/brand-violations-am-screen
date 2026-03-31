import { NextResponse } from "next/server"

import { mapNoteHistoryRecord } from "@/lib/api-mappers"
import { asNullableString, jsonError, parseRequestJson } from "@/lib/api-utils"
import { query } from "@/lib/db"
import type { NoteHistoryRecord } from "@/lib/db-types"

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url)
  const code = asNullableString(searchParams.get("code"))

  if (!code) {
    return jsonError("Missing required query parameter: code", 400)
  }

  try {
    const result = await query<NoteHistoryRecord>(
      `
        select note, "user", created_at
        from note_history
        where suspect_product_code = $1
        order by created_at desc, id desc
      `,
      [code],
    )

    return NextResponse.json(result.rows.map(mapNoteHistoryRecord))
  } catch (error) {
    console.error("[api/notes] GET failed:", error)
    return jsonError("Failed to load note history.")
  }
}

export async function POST(request: Request) {
  try {
    const body = await parseRequestJson(request)
    const suspectProductCode = asNullableString(body.suspectProductCode ?? body.suspect_product_code)
    const note = asNullableString(body.note)
    const user = asNullableString(body.user)

    if (!suspectProductCode || !note) {
      return jsonError("suspectProductCode and note are required.", 400)
    }

    const result = await query<NoteHistoryRecord>(
      `
        insert into note_history (suspect_product_code, note, "user")
        values ($1, $2, $3)
        returning suspect_product_code, note, "user", created_at
      `,
      [suspectProductCode, note, user],
    )

    return NextResponse.json({
      suspect_product_code: suspectProductCode,
      entry: mapNoteHistoryRecord(result.rows[0]),
    })
  } catch (error) {
    console.error("[api/notes] POST failed:", error)
    return jsonError("Failed to save note.", 500, error instanceof Error ? error.message : undefined)
  }
}
