import { betterAuth, type BetterAuthPlugin } from 'better-auth'
import { drizzleAdapter } from 'better-auth/adapters/drizzle'
import { AUTH_BASE_PATH } from '../config/constants'
import type { ServerConfig } from '../config/env'
import type { Database } from '../db/database'
import * as schema from '../db/schema'

/**
 * Login is Google only (decided). No email/password. Sign in with Apple joins `socialProviders` when the game
 * ships to iOS (App Store rule for apps with third-party login); it needs no table change.
 */
export function createAuth(db: Database, config: ServerConfig, plugins: BetterAuthPlugin[] = []) {
  const { google } = config.auth
  return betterAuth({
    appName: 'Farm Friends',
    baseURL: config.auth.url,
    basePath: AUTH_BASE_PATH,
    secret: config.auth.secret,
    trustedOrigins: [config.auth.clientOrigin],
    database: drizzleAdapter(db, {
      provider: 'pg',
      schema: {
        user: schema.user,
        session: schema.session,
        account: schema.account,
        verification: schema.verification,
      },
    }),
    emailAndPassword: { enabled: false },
    socialProviders: google
      ? {
          google: {
            clientId: google.clientId,
            clientSecret: google.clientSecret,
            // Signing out ends only our session, not Google's: without this it signs the last account back in unasked.
            prompt: 'select_account',
          },
        }
      : {},
    plugins,
  })
}

export type Auth = ReturnType<typeof createAuth>
