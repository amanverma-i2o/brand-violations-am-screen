import { NextResponse } from "next/server"

export function jsonError(message: string, status = 500, details?: unknown) {
  return NextResponse.json(
    {
      error: message,
      ...(details === undefined ? {} : { details }),
    },
    { status },
  )
}

export async function parseRequestJson(request: Request) {
  try {
    return await request.json()
  } catch {
    throw new Error("Invalid JSON request body.")
  }
}

export function asNullableString(value: unknown) {
  if (typeof value !== "string") {
    return null
  }

  const trimmed = value.trim()
  return trimmed.length > 0 ? trimmed : null
}

export function asString(value: unknown, fallback = "") {
  return asNullableString(value) ?? fallback
}

export function asBoolean(value: unknown, fallback = false) {
  if (typeof value === "boolean") return value
  if (typeof value === "number") return value !== 0
  if (typeof value !== "string") return fallback

  const normalized = value.trim().toLowerCase()
  if (normalized === "true" || normalized === "1" || normalized === "yes") return true
  if (normalized === "false" || normalized === "0" || normalized === "no") return false
  return fallback
}

export function asNullableInteger(value: unknown) {
  if (typeof value === "number" && Number.isFinite(value)) {
    return Math.trunc(value)
  }

  if (typeof value !== "string") {
    return null
  }

  const trimmed = value.trim()
  if (!trimmed) {
    return null
  }

  const parsed = Number.parseInt(trimmed, 10)
  return Number.isFinite(parsed) ? parsed : null
}

export function asStringArray(value: unknown) {
  if (!Array.isArray(value)) {
    return []
  }

  return value
    .map((entry) => asNullableString(entry))
    .filter((entry): entry is string => entry !== null)
}

export function decodeRouteParam(value: string) {
  return decodeURIComponent(value)
}
