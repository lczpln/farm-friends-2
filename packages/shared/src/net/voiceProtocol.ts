import { VOICE_SIGNAL_LIMITS } from '../constants/voice'
import type { PlayerId } from '../player/PlayerDoc'

/**
 * Proximity voice (#660), the same messages in every room where players meet. The server only introduces two players
 * who turned voice on and share an area, and passes their connection setup along; the voice itself goes
 * straight between their browsers. Setup data shows network addresses: never store or log it.
 */
export const VOICE_MSG = {
  /** client -> server: turn voice on or off for this seat (`VoiceSetRequest`); every seat starts off. */
  set: 'voice-set',
  /** client -> server: replace one failed connection without disturbing any other pair. */
  retry: 'voice-retry',
  /** server -> client: connect to this player (`VoicePairedMessage`). */
  paired: 'voice-paired',
  /** server -> client: close that connection (`VoicePartedMessage`). */
  parted: 'voice-parted',
  /** client -> server -> the pair's other client: connection setup (`VoiceSignal`). */
  signal: 'voice-signal',
  /** client -> server: hear this player or not (`VoiceMuteRequest`), kept in the asker's doc. */
  mute: 'voice-mute',
  /** server -> client: everyone this player muted (`VoiceMutesMessage`), when voice turns on and after each change. */
  mutes: 'voice-mutes',
} as const

export interface VoiceSetRequest {
  on: boolean
  /** This client gates its microphone by distance, so it can safely connect throughout the area. */
  area?: boolean
}

export interface VoiceRetryRequest {
  pair: string
}

export interface VoiceMuteRequest {
  /** The other player's seat (their key in the room's `farmers`). */
  sessionId: string
  muted: boolean
}

export interface VoiceMutesMessage {
  players: PlayerId[]
}

export interface VoicePairedMessage {
  /** Names this connection in every later message; a new one each time two players meet. */
  pair: string
  /** Room-local ordering of introductions. A repeated delivery keeps the same generation. */
  generation: number
  /** The other player's seat (their key in the room's `farmers`). */
  sessionId: string
  /** This side makes the offer (exactly one of the two does). */
  offers: boolean
}

export interface VoicePartedMessage {
  pair: string
  /** A replacement follows for this seat. Keep its retry delay. */
  retrying?: boolean
}

export interface VoiceDescription {
  type: 'offer' | 'answer'
  sdp: string
}

export interface VoiceCandidate {
  candidate: string
  sdpMid: string | null
  sdpMLineIndex: number | null
  /** Lets the browser reject delayed candidates from before an ICE restart. */
  usernameFragment?: string
}

export interface VoiceSignal {
  pair: string
  description?: VoiceDescription
  /** Several travel in one message, so a crowd's setup stays under the message limit. */
  candidates?: VoiceCandidate[]
}

/** A signaling message rebuilt from its known fields alone, or null when malformed, empty or too big. */
export function parseVoiceSignal(raw: unknown): VoiceSignal | null {
  if (!isObject(raw) || typeof raw.pair !== 'string') return null
  const signal: VoiceSignal = { pair: raw.pair }
  if (raw.description !== undefined) {
    const description = parseDescription(raw.description)
    if (!description) return null
    signal.description = description
  }
  if (raw.candidates !== undefined) {
    const candidates = parseCandidates(raw.candidates)
    if (!candidates) return null
    signal.candidates = candidates
  }
  return signal.description || signal.candidates ? signal : null
}

function parseDescription(raw: unknown): VoiceDescription | null {
  if (!isObject(raw)) return null
  const { type, sdp } = raw
  if ((type !== 'offer' && type !== 'answer') || !isText(sdp, VOICE_SIGNAL_LIMITS.sdpChars)) return null
  return { type, sdp }
}

function parseCandidates(raw: unknown): VoiceCandidate[] | null {
  if (!Array.isArray(raw) || raw.length === 0 || raw.length > VOICE_SIGNAL_LIMITS.candidatesPerMessage) return null
  const candidates: VoiceCandidate[] = []
  for (const item of raw as unknown[]) {
    if (!isObject(item)) return null
    const { candidate, sdpMid, sdpMLineIndex, usernameFragment } = item
    if (!isText(candidate, VOICE_SIGNAL_LIMITS.candidateChars)) return null
    if (sdpMid !== null && !isText(sdpMid, VOICE_SIGNAL_LIMITS.sdpMidChars)) return null
    if (sdpMLineIndex !== null && !isMediaLine(sdpMLineIndex)) return null
    if (usernameFragment !== undefined && !isText(usernameFragment, VOICE_SIGNAL_LIMITS.usernameFragmentChars))
      return null
    candidates.push({ candidate, sdpMid, sdpMLineIndex, ...(usernameFragment && { usernameFragment }) })
  }
  return candidates
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isText(value: unknown, maxChars: number): value is string {
  return typeof value === 'string' && value.length <= maxChars
}

function isMediaLine(value: unknown): value is number {
  return (
    typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= VOICE_SIGNAL_LIMITS.sdpMLineIndex
  )
}
