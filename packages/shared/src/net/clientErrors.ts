/**
 * Errors the game hit on a player's device, sent to the game server's log (Lucas 2026-12-12): a phone's console is
 * out of reach, and an uncaught error inside a frame stops Phaser's loop for good (the game freezes). Only servers
 * that are not production take them (test servers, dev).
 */
export const CLIENT_ERROR_PATH = '/api/client-errors'

/** What a device sends about one error. */
export interface ClientErrorReport {
  /** The error's message. */
  message: string
  /** Its stack, when the browser gave one. */
  stack: string
  /** Where it was caught: an uncaught error or a rejected promise. */
  kind: ClientErrorKind
  /** The page's address and the browser, to tell devices apart. */
  page: string
  userAgent: string
  /** Seconds since the page loaded. */
  uptimeSeconds: number
}

export const CLIENT_ERROR_KIND = { error: 'error', rejection: 'rejection' } as const
export type ClientErrorKind = (typeof CLIENT_ERROR_KIND)[keyof typeof CLIENT_ERROR_KIND]

/** Longest text kept from any field (a stack is the longest). */
export const CLIENT_ERROR_MAX_CHARS = 4000
/** A page sends at most this many reports: an error thrown on every frame would flood the log otherwise. */
export const CLIENT_ERROR_MAX_PER_PAGE = 10

/** Reads a report from an untrusted body, cutting every field to its size; null when it is not one. */
export function parseClientErrorReport(body: unknown): ClientErrorReport | null {
  if (typeof body !== 'object' || body === null) return null
  const raw = body as Record<string, unknown>
  if (typeof raw.message !== 'string') return null
  const kind = raw.kind === CLIENT_ERROR_KIND.rejection ? CLIENT_ERROR_KIND.rejection : CLIENT_ERROR_KIND.error
  const uptime = typeof raw.uptimeSeconds === 'number' && Number.isFinite(raw.uptimeSeconds) ? raw.uptimeSeconds : 0
  return {
    message: cut(raw.message),
    stack: cut(raw.stack),
    kind,
    page: cut(raw.page),
    userAgent: cut(raw.userAgent),
    uptimeSeconds: Math.max(0, Math.round(uptime)),
  }
}

function cut(value: unknown): string {
  return typeof value === 'string' ? value.slice(0, CLIENT_ERROR_MAX_CHARS) : ''
}
