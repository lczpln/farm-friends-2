import {
  FRIEND_ROUTES,
  type CharacterLook,
  type FriendEntry,
  type FriendList,
  type FriendRequestReply,
  type GiftReply,
  type GiftRequest,
} from '@ff2/shared'
import { API, GOOGLE_PROVIDER } from '../constants/account'
import {
  AccountError,
  type AccountErrorCode,
  type AccountGateway,
  type FarmSummary,
  type PlayerProfile,
  type Session,
} from './AccountGateway'

const HTTP_UNAUTHORIZED = 401
const JSON_HEADERS = { 'Content-Type': 'application/json' }

interface ServerUser {
  id: string
  name: string
}

/**
 * The game server's backend (M3): Better Auth's routes for the session and Google sign-in, the profile routes of
 * apps/server for the rest. The session is a cookie, so every call sends credentials.
 */
export class HttpAccountGateway implements AccountGateway {
  constructor(private readonly fetchImpl: typeof fetch = (input, init) => fetch(input, init)) {}

  async getSession(): Promise<Session | null> {
    const body = await this.call<{ user?: ServerUser } | null>('GET', API.session)
    return body?.user ? { userId: body.user.id, name: body.user.name } : null
  }

  /** Asks Better Auth for Google's page and goes there; the page comes back to this game signed in. */
  async signInWithGoogle(): Promise<null> {
    const body = await this.call<{ url?: string }>('POST', API.googleSignIn, {
      provider: GOOGLE_PROVIDER,
      callbackURL: window.location.href,
    })
    if (!body.url) throw new AccountError('rede')
    window.location.assign(body.url)
    return null
  }

  async signInDev(name?: string): Promise<Session> {
    const body = await this.call<{ user: ServerUser }>('POST', API.devSignIn, name ? { name } : {})
    return { userId: body.user.id, name: body.user.name }
  }

  async signOut(): Promise<void> {
    await this.call('POST', API.signOut, {})
  }

  getProfile(): Promise<PlayerProfile> {
    return this.call<PlayerProfile>('GET', API.profile)
  }

  async saveCharacter(name: string, look: CharacterLook): Promise<void> {
    await this.call('PUT', API.character, { name, look })
  }

  createFarm(name: string): Promise<FarmSummary> {
    return this.call<FarmSummary>('POST', API.farm, { name })
  }

  getFriends(): Promise<FriendList> {
    return this.call<FriendList>('GET', FRIEND_ROUTES.list)
  }

  requestFriend(name: string): Promise<FriendRequestReply> {
    return this.call<FriendRequestReply>('POST', FRIEND_ROUTES.request, { name })
  }

  acceptFriend(name: string): Promise<FriendEntry> {
    return this.call<FriendEntry>('POST', FRIEND_ROUTES.accept, { name })
  }

  refuseFriend(name: string): Promise<FriendEntry> {
    return this.call<FriendEntry>('POST', FRIEND_ROUTES.refuse, { name })
  }

  unfriend(name: string): Promise<FriendEntry> {
    return this.call<FriendEntry>('POST', FRIEND_ROUTES.unfriend, { name })
  }

  giftFriend(request: GiftRequest): Promise<GiftReply> {
    return this.call<GiftReply>('POST', FRIEND_ROUTES.gift, request)
  }

  private async call<T>(method: string, url: string, body?: unknown): Promise<T> {
    let response: Response
    try {
      response = await this.fetchImpl(url, {
        method,
        credentials: 'include',
        headers: body === undefined ? undefined : JSON_HEADERS,
        body: body === undefined ? undefined : JSON.stringify(body),
      })
    } catch {
      throw new AccountError('rede')
    }
    const parsed = parseJson(await response.text())
    if (!response.ok) {
      const { error, ...details } = (parsed ?? {}) as { error?: AccountErrorCode } & Record<string, unknown>
      const fallback: AccountErrorCode = response.status === HTTP_UNAUTHORIZED ? 'nao-autenticado' : 'rede'
      throw new AccountError(error ?? fallback, details)
    }
    return parsed as T
  }
}

/** A body as JSON, or null when empty or not JSON (the proxy's error page while the server is down). */
function parseJson(text: string): unknown {
  if (!text) return null
  try {
    return JSON.parse(text)
  } catch {
    return null
  }
}
