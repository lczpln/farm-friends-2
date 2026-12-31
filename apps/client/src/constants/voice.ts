import { atDensity, SECOND_MS } from '@ff2/shared'
import { SOUND } from './audio'

/**
 * Proximity voice on the player's device (#661, #663). Distances are shared with the server (`VOICE_DISTANCE`).
 * Cloudflare's free STUN server (Lucas 2026-12-23) only tells a browser its own public address; no voice passes there.
 */
export const VOICE_ICE_SERVERS: RTCIceServer[] = [{ urls: 'stun:stun.cloudflare.com:3478' }]

/** What the microphone asks of the browser: the game's own sound must not come back through it. */
export const MIC_CONSTRAINTS: MediaStreamConstraints = {
  audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
}

/** Connection setup leaves one message at a time this often, under the server's VOICE_SIGNAL_LIMITS.perSecond. */
export const VOICE_SIGNAL_EVERY_MS = 100

/** Time for a first exchange of descriptions or candidates, before allowing for other pairs in the queue. */
export const VOICE_DESCRIPTION_WAIT_MS = 3 * SECOND_MS

/** Fail closed if the browser stalls while removing a live microphone from a peer. */
export const VOICE_DETACH_TIMEOUT_MS = 250

/** How a voice sounds from afar (#663), to be tuned by ear. */
export const VOICE_SOUND = {
  /** Volume left at VOICE_DISTANCE.whisperTiles: "um cochicho bem baixinho". */
  whisperVolume: 0.12,
  /** The high notes a voice keeps, up close and at the edge of hearing (Hz): far voices sound muffled. */
  clearHz: 16_000,
  farHz: 1_800,
  /** A voice this far to the side on the screen's axis is as far left or right as it goes. */
  panTiles: 8,
  /** Never all the way to one ear. */
  maxPan: 0.7,
  /** Volume, tone and side slide to a new value over about this long (seconds), so steps never click. */
  slideSeconds: 0.12,
} as const

/** When a nearby player counts as speaking. */
export const VOICE_SPEAKING = {
  /** Loudness (RMS, 0-1) that lights the name chip. */
  level: 0.015,
  /** Kept lit over the short silences between words. */
  holdMs: 400,
  /** A WebRTC track can stay unmuted after its sender has stopped sending. */
  quietCheckMs: 80,
  samples: 512,
} as const

/** The music while someone near speaks (Lucas 2026-12-23: it dips a little). */
export const VOICE_MUSIC_DIP = {
  share: 0.5,
  /** Share of the music's volume it moves per second. */
  perSecond: 1.5,
  /** Whispers from this far or farther leave the music alone (volume of the voice). */
  fromVolume: 0.25,
} as const

/** Everything the game plays while this player's microphone is open (Lucas 2026-12-26): well under the voices. */
export const GAME_UNDER_MIC = {
  /** Of its volume, about 10 dB down: heard as half as loud. The music's own dip comes on top of it. */
  share: 0.3,
  /** Time constants of the slides: down at once, as an iPhone may jump louder; back up unhurried. */
  lowerSeconds: 0.06,
  riseSeconds: 0.3,
} as const

/** The microphone button over the Bolsa (Lucas 2026-12-23): dull while voice is off, paper when muted, lime when open. */
export const MIC_BUTTON = {
  gapAboveBag: atDensity(4),
  /** Its touch reaches past the disc. */
  touch: atDensity(24),
  muted: {
    key: 'disco-voz-mudo',
    size: atDensity(20),
    rimWidth: 1,
    colours: { fill: 0xfdd6b0, light: 0xffe2c7, rim: 0x30140f },
    bounce: { scale: 2, ms: 260 },
  },
  /** Voice is off (nobody is heard either): the paper is duller than a muted microphone's. */
  off: {
    key: 'disco-voz-desligada',
    size: atDensity(20),
    rimWidth: 1,
    colours: { fill: 0xb59c80, light: 0xc9b195, rim: 0x30140f },
    bounce: { scale: 2, ms: 260 },
  },
  open: {
    key: 'disco-voz-aberto',
    size: atDensity(20),
    rimWidth: 1,
    colours: { fill: 0xc2e04c, light: 0xe6f7a0, rim: 0x30140f },
    bounce: { scale: 2, ms: 260 },
  },
  /** Waiting for the browser's permission. */
  waitingAlpha: 0.6,
} as const

/** The crossed microphone on a muted player's name, and the touch of a name. */
export const CHIP_MIC = {
  width: 18,
  /** A name is a small target: its touch reaches this far past the chip. */
  touchPad: atDensity(4),
  /** A press that moved this far is a drag of the map, not a tap on the name. */
  dragPx: 10,
} as const

export const VOICE_SOUND_ID = { on: SOUND.confirm, off: SOUND.tap, denied: SOUND.denied } as const

/** The voice's words (pt-BR). */
export const VOICE_TEXT = {
  denied: 'Libere o microfone no navegador e toque de novo',
  unsupported: 'Este aparelho não consegue usar a voz',
  noConnection: (name: string) => `A voz não conectou com ${name}. Tentando de novo…`,
  muted: (name: string) => `Você não ouve mais ${name}`,
  unmuted: (name: string) => `Você voltou a ouvir ${name}`,
} as const

/** A direct connection that has not opened by then counts as failed. */
export const VOICE_CONNECT_TIMEOUT_MS = 20 * SECOND_MS

/** Keep the same connection across a brief loss of coverage, then ask for an ICE restart. */
export const VOICE_DISCONNECTED_MS = 4 * SECOND_MS

/**
 * How long an open microphone waits for the next map. A slow phone may take the loading of a whole trip (the seat has no
 * limit of its own, then the doc), so it is well past `JOIN_DOC_TIMEOUT_MS`; a join that fails closes it at once.
 */
export const VOICE_TRAVEL_MAX_MS = 45 * SECOND_MS
