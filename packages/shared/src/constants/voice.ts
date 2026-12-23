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
  /** Two talkers this close are introduced to each other. */
  joinTiles: VOICE_DISTANCE.silentTiles,
  /** Only past this do they part, so two players at the edge don't reconnect over and over. */
  leaveTiles: VOICE_DISTANCE.silentTiles + 3,
  /** How often the rooms look at the distances, in ms. */
  checkMs: 500,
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
  candidateChars: 400,
  sdpMidChars: 32,
  /** Highest media line a candidate may name (one audio track uses line 0). */
  sdpMLineIndex: 8,
} as const

/** How many players one player may keep muted (their doc holds the list). */
export const VOICE_MUTES_MAX = 200
