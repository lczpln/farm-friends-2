import { defaultStarterLook } from '@ff2/shared'
import { DEV_SIGN_IN_PATH } from '../auth/devLogin/devLoginPlugin'
import { AUTH_BASE_PATH } from '../config/constants'
import { ACCOUNT_ROUTES } from '../http/accountRoutes'

/** A dev player signed in on a game server with dev login on (tests, perf bots): their session cookie and id. */
export interface DevFarmer {
  cookie: string
  id: string
}

/** Sends JSON to the game server as a page of `origin` would (the server checks the origin). */
export function sendJson(url: string, origin: string, path: string, cookie?: string, body?: unknown, method = 'POST') {
  return fetch(`${url}${path}`, {
    method,
    headers: { origin, 'content-type': 'application/json', ...(cookie ? { cookie } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
}

/** Signs a new dev player in and gives them a character and a farm. Throws when the server refuses a step. */
export async function newDevFarmer(url: string, origin: string, name: string, farmName: string): Promise<DevFarmer> {
  const signIn = await sendJson(url, origin, `${AUTH_BASE_PATH}${DEV_SIGN_IN_PATH}`, undefined, { name })
  const cookie = signIn.headers
    .getSetCookie()
    .map((value) => value.split(';')[0])
    .join('; ')
  const steps = [
    await sendJson(url, origin, ACCOUNT_ROUTES.character, cookie, { name, look: defaultStarterLook('mulher') }, 'PUT'),
    await sendJson(url, origin, ACCOUNT_ROUTES.farm, cookie, { name: farmName }),
  ]
  const failed = steps.find((response) => !response.ok)
  if (!signIn.ok || failed) throw new Error(`dev farmer ${name}: ${(failed ?? signIn).status}`)
  const session = await fetch(`${url}${AUTH_BASE_PATH}/get-session`, { headers: { cookie } })
  const { user } = (await session.json()) as { user: { id: string } }
  return { cookie, id: user.id }
}
