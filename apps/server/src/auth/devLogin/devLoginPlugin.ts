/**
 * DEVELOPMENT ONLY. Signs in as a throwaway local user without Google, so the game can be played and tested
 * offline. Loaded only by loadAuthPlugins when NODE_ENV is not production and FF2_DEV_LOGIN=1; production builds
 * replace NODE_ENV at build time, so this file is not even in the bundle (checked by build.test.ts).
 */
import type { BetterAuthPlugin } from 'better-auth'
import { createAuthEndpoint } from 'better-auth/api'
import { setSessionCookie } from 'better-auth/cookies'

/** Path under the auth base path: POST /api/auth/dev/sign-in { name? }. */
export const DEV_SIGN_IN_PATH = '/dev/sign-in'
const DEV_EMAIL_DOMAIN = 'dev.farm-friends.local'
const DEFAULT_DEV_NAME = 'Dev'
const DEV_PROVISIONING_METHOD = 'ff2-dev-login'
const MAX_DEV_NAME_LENGTH = 24
const NAME_TO_SLUG = /[^a-z0-9]+/g

export function devLoginPlugin(): BetterAuthPlugin {
  return {
    id: 'ff2-dev-login',
    endpoints: {
      devSignIn: createAuthEndpoint(DEV_SIGN_IN_PATH, { method: 'POST' }, async (ctx) => {
        const name = readName(ctx.body)
        const email = `${slug(name)}@${DEV_EMAIL_DOMAIN}`
        const adapter = ctx.context.internalAdapter
        const existing = await adapter.findUserByEmail(email)
        const user =
          existing?.user ??
          (await adapter.createUser({ name, email, emailVerified: true }, { method: DEV_PROVISIONING_METHOD }))
        const session = await adapter.createSession(user.id)
        await setSessionCookie(ctx, { session, user })
        return ctx.json({ user: { id: user.id, name: user.name, email: user.email } })
      }),
    },
  }
}

function readName(body: unknown): string {
  const raw = typeof body === 'object' && body !== null ? (body as { name?: unknown }).name : undefined
  const name = typeof raw === 'string' ? raw.trim().slice(0, MAX_DEV_NAME_LENGTH) : ''
  return name || DEFAULT_DEV_NAME
}

function slug(name: string): string {
  return name.toLowerCase().replace(NAME_TO_SLUG, '-') || DEFAULT_DEV_NAME.toLowerCase()
}
