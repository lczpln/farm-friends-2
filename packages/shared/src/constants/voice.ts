/**
 * Proximity voice (#647): players hear each other by the distance between their characters, in tiles. Starting numbers
 * suggested in #663, to be tuned by ear on real phones.
 */
export const VOICE_DISTANCE = {
  /** Up to here a voice is clear and at full volume. */
  fullTiles: 3,
  /** About here it is already a quiet whisper. */
  whisperTiles: 12,
  /** From here on nothing is heard. */
  silentTiles: 20,
} as const

/** When the server connects and disconnects two players' voices (#660). */
export const VOICE_PAIRING = {
  /** How often the rooms check area changes, in ms. */
  checkMs: 500,
  /** A pair can only be replaced this often, even when both peers ask. */
  retryMs: 2_000,
  /** Cap re-registration, introduction and pair replacement backoff on both ends. */
  retryMaxMs: 60_000,
} as const

/**
 * What the server takes of a signaling message; anything past it is dropped. The client paces itself under
 * `perSecond`, which leaves room for walking and work below the room's own message limit.
 */
export const VOICE_SIGNAL_LIMITS = {
  perSecond: 15,
  /** Characters of one session description (an audio-only one is 2-3 thousand). */
  sdpChars: 8_000,
  candidatesPerMessage: 16,
  /** The room's 16 KiB message also has to fit an SDP and the candidates' ICE generation identifiers. */
  candidatesWithDescription: 8,
  candidateChars: 400,
  usernameFragmentChars: 256,
  sdpMidChars: 32,
  /** Highest media line a candidate may name (one audio track uses line 0). */
  sdpMLineIndex: 8,
} as const

/** How many players one player may keep muted (their doc holds the list). */
export const VOICE_MUTES_MAX = 200
