import type { IncomingMessage, ServerResponse } from 'node:http'
import type { AccountRefusal, AccountService } from '../account/AccountService'
import { HTTP_STATUS, readJson, sendJson } from './json'

export const ACCOUNT_ROUTES = {
  profile: '/api/profile',
  character: '/api/profile/character',
  farm: '/api/farm',
} as const

const REFUSAL_STATUS: Record<AccountRefusal['refused'], number> = {
  'personagem-invalido': HTTP_STATUS.badRequest,
  'nome-invalido': HTTP_STATUS.badRequest,
  'sem-personagem': HTTP_STATUS.conflict,
  'fazenda-existe': HTTP_STATUS.conflict,
}

type Handler = (req: IncomingMessage, res: ServerResponse, userId: string) => Promise<void>

/** Onboarding routes, keyed by "METHOD path". All need a session. */
export function accountRoutes(accounts: AccountService): Map<string, Handler> {
  return new Map<string, Handler>([
    [
      `GET ${ACCOUNT_ROUTES.profile}`,
      async (_req, res, userId) => sendJson(res, HTTP_STATUS.ok, await accounts.getProfile(userId)),
    ],
    [
      `PUT ${ACCOUNT_ROUTES.character}`,
      async (req, res, userId) => {
        const result = await accounts.saveCharacter(userId, await readJson(req))
        if (result.ok) sendJson(res, HTTP_STATUS.noContent)
        else sendRefusal(res, result.refusal)
      },
    ],
    [
      `POST ${ACCOUNT_ROUTES.farm}`,
      async (req, res, userId) => {
        const body = await readJson(req)
        const name = typeof body === 'object' && body !== null ? (body as { name?: unknown }).name : undefined
        const result = await accounts.createFarm(userId, name)
        if (result.ok) sendJson(res, HTTP_STATUS.created, result.value)
        else sendRefusal(res, result.refusal)
      },
    ],
  ])
}

function sendRefusal(res: ServerResponse, refusal: AccountRefusal): void {
  const { refused, ...details } = refusal
  sendJson(res, REFUSAL_STATUS[refused], { error: refused, ...details })
}
