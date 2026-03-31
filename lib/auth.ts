import { OAuth2Client } from "google-auth-library"

export type AuthResult =
  | { authenticated: true; user: string }
  | { authenticated: false; error: string }

const IAP_AUDIENCE = process.env.IAP_AUDIENCE
const API_KEY = process.env.API_KEY

let oauthClient: OAuth2Client | null = null

function getOAuthClient() {
  if (!oauthClient) {
    oauthClient = new OAuth2Client()
  }
  return oauthClient
}

export async function verifyRequest(request: Request): Promise<AuthResult> {
  // Production: validate IAP JWT
  if (IAP_AUDIENCE) {
    const jwtAssertion = request.headers.get("x-goog-iap-jwt-assertion")
    if (!jwtAssertion) {
      return { authenticated: false, error: "Missing IAP JWT assertion." }
    }

    try {
      const ticket = await getOAuthClient().verifySignedJwtWithCertsAsync(
        jwtAssertion,
        "https://www.gstatic.com/iap/verify/public_key-jwk",
        [IAP_AUDIENCE],
        ["https://cloud.google.com/iap"],
      )
      const payload = ticket.getPayload()
      const email = payload?.email
      if (!email) {
        return { authenticated: false, error: "JWT missing email claim." }
      }
      return { authenticated: true, user: email }
    } catch {
      return { authenticated: false, error: "Invalid IAP JWT." }
    }
  }

  // Development: validate API key if configured
  if (API_KEY) {
    const providedKey = request.headers.get("x-api-key")
    if (providedKey !== API_KEY) {
      return { authenticated: false, error: "Invalid API key." }
    }
    return { authenticated: true, user: "dev-user" }
  }

  // Local development with no auth config: allow all requests
  if (process.env.NODE_ENV === "development") {
    return { authenticated: true, user: "local-dev" }
  }

  return { authenticated: false, error: "No authentication method configured." }
}
