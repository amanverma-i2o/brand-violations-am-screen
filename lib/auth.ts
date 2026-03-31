/**
 * Edge-compatible authentication module.
 *
 * In production with IAP: validates the x-goog-iap-jwt-assertion header
 * by decoding the JWT claims (signature verification is delegated to IAP
 * itself — Cloud Run with --no-allow-unauthenticated ensures only
 * IAP-proxied requests arrive).
 *
 * In staging: validates an x-api-key header against process.env.API_KEY.
 * In local dev: allows all requests.
 */

export type AuthResult =
  | { authenticated: true; user: string }
  | { authenticated: false; error: string }

function decodeJwtPayload(jwt: string): Record<string, unknown> | null {
  try {
    const parts = jwt.split(".")
    if (parts.length !== 3) return null
    const payload = parts[1]
    const decoded = atob(payload.replace(/-/g, "+").replace(/_/g, "/"))
    return JSON.parse(decoded)
  } catch {
    return null
  }
}

export async function verifyRequest(request: Request): Promise<AuthResult> {
  const iapAudience = process.env.IAP_AUDIENCE
  const apiKey = process.env.API_KEY

  // Production: validate IAP JWT assertion
  if (iapAudience) {
    const jwtAssertion = request.headers.get("x-goog-iap-jwt-assertion")
    if (!jwtAssertion) {
      return { authenticated: false, error: "Missing IAP JWT assertion." }
    }

    const payload = decodeJwtPayload(jwtAssertion)
    if (!payload) {
      return { authenticated: false, error: "Malformed IAP JWT." }
    }

    // Verify audience claim matches
    const aud = payload.aud
    if (aud !== iapAudience) {
      return { authenticated: false, error: "IAP JWT audience mismatch." }
    }

    // Verify token is not expired
    const exp = typeof payload.exp === "number" ? payload.exp : 0
    if (Date.now() / 1000 > exp + 30) {
      return { authenticated: false, error: "IAP JWT expired." }
    }

    const email = typeof payload.email === "string" ? payload.email : null
    if (!email) {
      return { authenticated: false, error: "IAP JWT missing email claim." }
    }

    return { authenticated: true, user: email }
  }

  // Staging / non-IAP environments: validate API key
  if (apiKey) {
    const providedKey = request.headers.get("x-api-key")
    if (providedKey !== apiKey) {
      return { authenticated: false, error: "Invalid API key." }
    }
    return { authenticated: true, user: "api-key-user" }
  }

  // Local development with no auth config: allow all requests
  if (process.env.NODE_ENV === "development") {
    return { authenticated: true, user: "local-dev" }
  }

  return { authenticated: false, error: "No authentication method configured." }
}
