import { AUTH_BASE_PATH, DEFAULT_FLUSH_INTERVAL_MS, DEFAULT_PORT } from './constants'

/** Environment variables the server reads. Secrets come only from here, never from the repository. */
export const ENV = {
  nodeEnv: 'NODE_ENV',
  port: 'PORT',
  databaseUrl: 'DATABASE_URL',
  authSecret: 'BETTER_AUTH_SECRET',
  authUrl: 'BETTER_AUTH_URL',
  clientOrigin: 'CLIENT_ORIGIN',
  googleClientId: 'GOOGLE_CLIENT_ID',
  googleClientSecret: 'GOOGLE_CLIENT_SECRET',
  devLogin: 'FF2_DEV_LOGIN',
  flushIntervalMs: 'FLUSH_INTERVAL_MS',
} as const

const PRODUCTION = 'production'
const ENABLED = '1'
const DEV_AUTH_SECRET = 'ff2-dev-secret-never-used-in-production-000'
const DEV_AUTH_URL = `http://localhost:${DEFAULT_PORT}`
const DEV_CLIENT_ORIGIN = 'http://localhost:5173'

export interface GoogleCredentials {
  clientId: string
  clientSecret: string
}

export interface ServerConfig {
  production: boolean
  port: number
  databaseUrl: string
  auth: {
    secret: string
    /** Public URL of this server, Better Auth's baseURL (OAuth callbacks go to `${url}${AUTH_BASE_PATH}`). */
    url: string
    clientOrigin: string
    /** Absent in development without credentials: Google sign-in is then off and only the dev login works. */
    google: GoogleCredentials | null
  }
  /** The development login bypass (FF2_DEV_LOGIN=1). Never true in production. */
  devLogin: boolean
  flushIntervalMs: number
}

export class ConfigError extends Error {
  override name = 'ConfigError'
}

type Env = Readonly<Record<string, string | undefined>>

/** Reads and checks the server's settings. Production refuses to start without its secrets or with the bypass. */
export function loadServerConfig(env: Env): ServerConfig {
  const production = env[ENV.nodeEnv] === PRODUCTION
  const devLogin = env[ENV.devLogin] === ENABLED
  if (production && devLogin) {
    throw new ConfigError(`${ENV.devLogin} must not be set in production`)
  }

  const google = readGoogle(env)
  if (production && !google) {
    throw new ConfigError(`${ENV.googleClientId} and ${ENV.googleClientSecret} are required in production`)
  }

  return {
    production,
    port: readInteger(env, ENV.port, DEFAULT_PORT),
    databaseUrl: required(env, ENV.databaseUrl),
    auth: {
      secret: production ? required(env, ENV.authSecret) : (env[ENV.authSecret] ?? DEV_AUTH_SECRET),
      url: production ? required(env, ENV.authUrl) : (env[ENV.authUrl] ?? DEV_AUTH_URL),
      clientOrigin: production ? required(env, ENV.clientOrigin) : (env[ENV.clientOrigin] ?? DEV_CLIENT_ORIGIN),
      google,
    },
    devLogin,
    flushIntervalMs: readInteger(env, ENV.flushIntervalMs, DEFAULT_FLUSH_INTERVAL_MS),
  }
}

export { AUTH_BASE_PATH }

function readGoogle(env: Env): GoogleCredentials | null {
  const clientId = env[ENV.googleClientId]
  const clientSecret = env[ENV.googleClientSecret]
  return clientId && clientSecret ? { clientId, clientSecret } : null
}

function required(env: Env, name: string): string {
  const value = env[name]
  if (!value) throw new ConfigError(`${name} is required`)
  return value
}

function readInteger(env: Env, name: string, fallback: number): number {
  const raw = env[name]
  if (raw === undefined || raw === '') return fallback
  const value = Number(raw)
  if (!Number.isInteger(value) || value <= 0) throw new ConfigError(`${name} must be a positive integer`)
  return value
}
