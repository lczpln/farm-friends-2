import { isPushEvent, type PushEvent } from './pushEvents'

/** The key a browser needs to subscribe, and the player's devices. */
export const PUSH_ROUTES = { key: '/api/push/key', devices: '/api/push/devices' } as const

/** The server's public VAPID key; null on a server that sends no notifications. */
export interface PushKeyReply {
  key: string | null
}

/** One browser's address for notifications, as `PushSubscription.toJSON()` writes it. */
export interface PushDevice {
  endpoint: string
  keys: { p256dh: string; auth: string }
}

/** What a device tells the server: its address, and the news it does not want. */
export interface PushSignUp extends PushDevice {
  muted?: PushEvent[]
}

/**
 * The browsers' own push services: Google's, Apple's, Mozilla's and Microsoft's. The server calls the endpoint it is
 * given, so it takes no other host.
 */
const PUSH_ENDPOINT =
  /^https:\/\/([\w-]+\.)*(fcm\.googleapis\.com|push\.apple\.com|push\.services\.mozilla\.com|notify\.windows\.com)\/\S+$/
const MAX_ENDPOINT_LENGTH = 1024
/** Sizes set by the Web Push standard (RFC 8291): an uncompressed P-256 point and a 16 byte secret, in base64url. */
const P256DH = /^[\w-]{87}=?$/
const AUTH = /^[\w-]{22}(==)?$/

export function isPushEndpoint(value: unknown): value is string {
  return typeof value === 'string' && value.length <= MAX_ENDPOINT_LENGTH && PUSH_ENDPOINT.test(value)
}

export function isPushSignUp(value: unknown): value is PushSignUp {
  const { endpoint, keys, muted = [] } = (value ?? {}) as Partial<PushSignUp>
  return (
    isPushEndpoint(endpoint) &&
    typeof keys?.p256dh === 'string' &&
    typeof keys.auth === 'string' &&
    P256DH.test(keys.p256dh) &&
    AUTH.test(keys.auth) &&
    Array.isArray(muted) &&
    muted.every(isPushEvent)
  )
}
