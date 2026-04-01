import { Connector, type IpAddressTypes } from "@google-cloud/cloud-sql-connector"
import { SecretManagerServiceClient } from "@google-cloud/secret-manager"
import { Pool, type PoolConfig, type QueryResult, type QueryResultRow } from "pg"

const SECRET_VERSION_NAME =
  process.env.DB_SECRET_VERSION_NAME ??
  "projects/802591513728/secrets/i2o_local_app_db_details/versions/latest"
const DEFAULT_POOL_OPTIONS = {
  max: 10,
  idleTimeoutMillis: 30_000,
  connectionTimeoutMillis: 15_000,
} satisfies Pick<PoolConfig, "max" | "idleTimeoutMillis" | "connectionTimeoutMillis">

type SupportedSecretShape = Record<string, unknown>
type ConnectorIpType = "PUBLIC" | "PRIVATE" | "PSC"

type PoolTarget = {
  kind: "pool"
  poolConfig: PoolConfig
}

type ConnectorTarget = {
  kind: "connector"
  poolConfig: PoolConfig
  instanceConnectionName: string
  ipType: ConnectorIpType
}

type DatabaseConnectionTarget = PoolTarget | ConnectorTarget

type ResolvedDatabaseConfig = {
  primary: DatabaseConnectionTarget
  fallback?: DatabaseConnectionTarget
}

type ActiveDatabaseConnection = {
  pool: Pool
  connector?: Connector
}

declare global {
  // eslint-disable-next-line no-var
  var __brandViolationDbConnectionPromise: Promise<ActiveDatabaseConnection> | undefined
}

let secretClient: SecretManagerServiceClient | null = null

function getSecretClient() {
  if (!secretClient) {
    secretClient = new SecretManagerServiceClient()
  }

  return secretClient
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0
}

function normalizeBoolean(value: unknown): boolean {
  if (typeof value === "boolean") return value
  if (typeof value === "number") return value !== 0
  if (typeof value !== "string") return false

  const normalized = value.trim().toLowerCase()
  return normalized === "true" || normalized === "1" || normalized === "yes" || normalized === "require"
}

function quoteIdentifier(identifier: string) {
  return `"${identifier.replace(/"/g, "\"\"")}"`
}

function getDatabaseNameOverride() {
  return process.env.DB_DATABASE_NAME?.trim() || null
}

function getSchemaName() {
  return process.env.DB_SCHEMA_NAME?.trim() || "i2oretail_dev"
}

function pickString(record: SupportedSecretShape, keys: string[]) {
  for (const key of keys) {
    const value = record[key]
    if (isNonEmptyString(value)) {
      return value.trim()
    }
  }

  return null
}

function pickNumber(record: SupportedSecretShape, keys: string[]) {
  for (const key of keys) {
    const value = record[key]
    if (typeof value === "number" && Number.isFinite(value)) {
      return value
    }

    if (typeof value === "string" && value.trim().length > 0) {
      const parsed = Number(value)
      if (Number.isFinite(parsed)) {
        return parsed
      }
    }
  }

  return null
}

function normalizeSecretRecord(payload: SupportedSecretShape) {
  return Object.fromEntries(Object.entries(payload).map(([key, value]) => [key.toLowerCase(), value]))
}

function normalizeConnectionString(value: string) {
  const trimmed = value.trim()
  return trimmed.startsWith("jdbc:") ? trimmed.slice(5) : trimmed
}

function applyDatabaseOverrideToConnectionString(connectionString: string) {
  const databaseNameOverride = getDatabaseNameOverride()
  if (!databaseNameOverride) {
    return connectionString
  }

  const parsed = parseUrl(connectionString)
  if (!parsed) {
    return connectionString
  }

  parsed.pathname = `/${databaseNameOverride}`
  return parsed.toString()
}

function buildSearchPathOptions() {
  return `-c search_path=${getSchemaName()},public`
}

function parseUrl(value: string) {
  try {
    return new URL(normalizeConnectionString(value))
  } catch {
    return null
  }
}

function isConnectorOnlyConnectionString(value: string) {
  const parsed = parseUrl(value)
  return Boolean(parsed && parsed.hostname === "google" && parsed.searchParams.has("cloudSqlInstance"))
}

function collectCandidateRecords(payload: SupportedSecretShape): SupportedSecretShape[] {
  const candidates: SupportedSecretShape[] = [normalizeSecretRecord(payload)]

  for (const value of Object.values(payload)) {
    if (value && typeof value === "object" && !Array.isArray(value)) {
      candidates.push(...collectCandidateRecords(value as SupportedSecretShape))
    }
  }

  return candidates
}

function getSslConfig(record: SupportedSecretShape, defaultEnabled = true) {
  const explicitSslMode = pickString(record, ["sslmode"])
  const sslEnabled =
    normalizeBoolean(record.ssl) ||
    normalizeBoolean(record.use_ssl) ||
    normalizeBoolean(record.require_ssl) ||
    explicitSslMode === "require" ||
    (defaultEnabled &&
      explicitSslMode !== "disable" &&
      explicitSslMode !== "allow" &&
      explicitSslMode !== "prefer" &&
      explicitSslMode !== "false")

  return sslEnabled ? { rejectUnauthorized: false } : undefined
}

function buildDirectPoolTargetFromRecord(record: SupportedSecretShape): PoolTarget | null {
  const user = pickString(record, ["user", "username", "db_user", "dbuser", "postgresql_user"])
  const password = pickString(record, ["password", "pass", "db_password", "dbpassword", "postgresql_password"])
  const host = pickString(record, [
    "host",
    "hostname",
    "server",
    "db_host",
    "dbhost",
    "postgresql_host_ip",
    "postgresql_host",
  ])
  const port = pickNumber(record, ["port", "db_port", "dbport", "postgresql_port"]) ?? 5432
  const database = pickString(record, ["database", "dbname", "db_name", "name", "postgresql_database"])

  if (!host || !user || !password || !database) {
    return null
  }

  return {
    kind: "pool",
    poolConfig: {
      host,
      port,
      user,
      password,
      database: getDatabaseNameOverride() ?? database,
      options: buildSearchPathOptions(),
      ssl: getSslConfig(record, true),
      ...DEFAULT_POOL_OPTIONS,
    },
  }
}

function buildUrlPoolTargetFromRecord(record: SupportedSecretShape): PoolTarget | null {
  const connectionString = pickString(record, [
    "database_url",
    "databaseurl",
    "connection_string",
    "connectionstring",
    "url",
  ])

  if (!connectionString || isConnectorOnlyConnectionString(connectionString)) {
    return null
  }

  const user = pickString(record, ["user", "username", "db_user", "dbuser", "postgresql_user"])
  const password = pickString(record, ["password", "pass", "db_password", "dbpassword", "postgresql_password"])

  return {
    kind: "pool",
    poolConfig: {
      connectionString: applyDatabaseOverrideToConnectionString(normalizeConnectionString(connectionString)),
      user: user ?? undefined,
      password: password ?? undefined,
      options: buildSearchPathOptions(),
      ssl: getSslConfig(record, true),
      ...DEFAULT_POOL_OPTIONS,
    },
  }
}

function buildConnectorTargetFromRecord(record: SupportedSecretShape): ConnectorTarget | null {
  const connectionString = pickString(record, [
    "database_url",
    "databaseurl",
    "connection_string",
    "connectionstring",
    "url",
  ])

  if (!connectionString || !isConnectorOnlyConnectionString(connectionString)) {
    return null
  }

  const parsed = parseUrl(connectionString)
  if (!parsed) {
    return null
  }

  const instanceConnectionName = parsed.searchParams.get("cloudSqlInstance")
  const user =
    parsed.searchParams.get("user") ?? pickString(record, ["user", "username", "db_user", "dbuser", "postgresql_user"])
  const password =
    parsed.searchParams.get("password") ??
    pickString(record, ["password", "pass", "db_password", "dbpassword", "postgresql_password"])
  const database = parsed.pathname.replace(/^\//, "") || pickString(record, ["database", "dbname", "db_name", "name"])
  const ipType = (parsed.searchParams.get("ipType")?.toUpperCase() as ConnectorIpType | null) ??
    (process.env.DB_IP_TYPE?.toUpperCase() as ConnectorIpType | null) ??
    "PUBLIC"

  if (!instanceConnectionName || !user || !password || !database) {
    return null
  }

  return {
    kind: "connector",
    instanceConnectionName,
    ipType,
    poolConfig: {
      user,
      password,
      database: getDatabaseNameOverride() ?? database,
      options: buildSearchPathOptions(),
      ...DEFAULT_POOL_OPTIONS,
    },
  }
}

function buildDatabaseConfigFromSecretPayload(secretPayload: string): ResolvedDatabaseConfig {
  const trimmedPayload = secretPayload.trim()
  if (!trimmedPayload) {
    throw new Error("Database secret payload is empty.")
  }

  if (!trimmedPayload.startsWith("{")) {
    return {
      primary: {
        kind: "pool",
        poolConfig: {
          connectionString: applyDatabaseOverrideToConnectionString(trimmedPayload),
          ...DEFAULT_POOL_OPTIONS,
        },
      },
    }
  }

  const parsed = JSON.parse(trimmedPayload) as SupportedSecretShape
  const candidates = collectCandidateRecords(parsed)
  const directTarget = candidates.map(buildDirectPoolTargetFromRecord).find(Boolean)
  const connectorTarget = candidates.map(buildConnectorTargetFromRecord).find(Boolean)
  const urlTarget = candidates.map(buildUrlPoolTargetFromRecord).find(Boolean)

  if (directTarget) {
    return {
      primary: directTarget,
      fallback: connectorTarget ?? urlTarget ?? undefined,
    }
  }

  if (connectorTarget) {
    return {
      primary: connectorTarget,
      fallback: urlTarget ?? undefined,
    }
  }

  if (urlTarget) {
    return {
      primary: urlTarget,
    }
  }

  throw new Error(
    "Database secret JSON is missing a supported connection shape. Expected direct Postgres credentials or a connection URL.",
  )
}

async function fetchDatabaseSecretPayload() {
  const [version] = await getSecretClient().accessSecretVersion({
    name: SECRET_VERSION_NAME,
  })

  const payload = version.payload?.data?.toString("utf8")
  if (!payload) {
    throw new Error(`Secret ${SECRET_VERSION_NAME} did not contain a payload.`)
  }

  return payload
}

export async function getDatabaseConfig(): Promise<ResolvedDatabaseConfig> {
  if (isNonEmptyString(process.env.DATABASE_URL)) {
    return {
      primary: {
        kind: "pool",
        poolConfig: {
          connectionString: applyDatabaseOverrideToConnectionString(process.env.DATABASE_URL.trim()),
          options: buildSearchPathOptions(),
          ...DEFAULT_POOL_OPTIONS,
        },
      },
    }
  }

  return buildDatabaseConfigFromSecretPayload(await fetchDatabaseSecretPayload())
}

async function createActiveConnection(target: DatabaseConnectionTarget): Promise<ActiveDatabaseConnection> {
  if (target.kind === "pool") {
    return {
      pool: new Pool(target.poolConfig),
    }
  }

  const connector = new Connector()
  const connectorOptions = await connector.getOptions({
    instanceConnectionName: target.instanceConnectionName,
    ipType: target.ipType as IpAddressTypes,
  })

  return {
    connector,
    pool: new Pool({
      ...connectorOptions,
      ...target.poolConfig,
    }),
  }
}

async function testConnection(target: DatabaseConnectionTarget) {
  const connection = await createActiveConnection(target)
  connection.pool.on("error", (error) => {
    console.error("[db] Unexpected pool error:", error)
  })

  try {
    await connection.pool.query("SELECT 1")
    return connection
  } catch (error) {
    await connection.pool.end().catch(() => undefined)
    connection.connector?.close()
    throw error
  }
}

export async function connectWithDatabaseConfig(databaseConfig: ResolvedDatabaseConfig): Promise<ActiveDatabaseConnection> {
  try {
    return await testConnection(databaseConfig.primary)
  } catch (primaryError) {
    if (!databaseConfig.fallback) {
      throw primaryError
    }

    console.warn("[db] Primary DB connection failed, retrying with fallback connector settings.")
    return testConnection(databaseConfig.fallback)
  }
}

export async function getPool(): Promise<Pool> {
  if (!globalThis.__brandViolationDbConnectionPromise) {
    globalThis.__brandViolationDbConnectionPromise = getDatabaseConfig().then(connectWithDatabaseConfig)
  }

  const connection = await globalThis.__brandViolationDbConnectionPromise
  return connection.pool
}

export async function query<T extends QueryResultRow = QueryResultRow>(
  text: string,
  params: unknown[] = [],
): Promise<QueryResult<T>> {
  const pool = await getPool()
  return pool.query<T>(text, params)
}

export async function closePool() {
  if (!globalThis.__brandViolationDbConnectionPromise) {
    return
  }

  const connection = await globalThis.__brandViolationDbConnectionPromise
  globalThis.__brandViolationDbConnectionPromise = undefined
  await connection.pool.end()
  connection.connector?.close()
}

export { buildDatabaseConfigFromSecretPayload, quoteIdentifier }
export const DB_SCHEMA_NAME = getSchemaName()
export { SECRET_VERSION_NAME, getDatabaseNameOverride }
