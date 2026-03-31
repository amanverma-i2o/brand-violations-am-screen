import { NextResponse } from "next/server"
import type { NextRequest } from "next/server"

import { verifyRequest } from "@/lib/auth"

export async function middleware(request: NextRequest) {
  const result = await verifyRequest(request)

  if (!result.authenticated) {
    return NextResponse.json({ error: result.error }, { status: 401 })
  }

  // Pass the authenticated user identity to API route handlers
  const requestHeaders = new Headers(request.headers)
  requestHeaders.set("x-authenticated-user", result.user)

  return NextResponse.next({
    request: { headers: requestHeaders },
  })
}

export const config = {
  matcher: ["/api/:path*"],
}
