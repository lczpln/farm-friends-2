import {
  parseVoiceSignal,
  VOICE_MSG,
  VOICE_PAIRING,
  VOICE_SIGNAL_LIMITS,
  type PlayerId,
  type VoicePairedMessage,
  type VoicePartedMessage,
  type VoiceSignal,
} from '@ff2/shared'
import { SignalBudget } from './SignalBudget'

/** Where a seat's player is, as the server knows it. */
export interface VoicePlace {
  playerId: PlayerId
  /** Voices never cross between areas of one room (a farm and its interiors). */
  area: string
  x: number
  y: number
}

export interface VoiceHost {
  /** Undefined for a seat that no longer plays here (left, went through a door, replaced by another tab). */
  placeOf: (sessionId: string) => VoicePlace | undefined
  send: (sessionId: string, type: string, message: VoicePairedMessage | VoicePartedMessage | VoiceSignal) => void
  now: () => number
  newPairId: () => string
}

interface Pair {
  a: string
  b: string
}

/**
 * Who may hear whom in one room (#660): introduces two seats that turned voice on and stand within hearing range, and
 * passes connection setup only inside such a pair. Everything lives in memory and nothing is logged: the setup shows
 * the players' network addresses.
 */
export class VoicePairs {
  /** Seats with voice on. */
  private readonly talkers = new Map<string, SignalBudget>()
  private readonly pairs = new Map<string, Pair>()

  constructor(private readonly host: VoiceHost) {}

  set(sessionId: string, on: boolean): void {
    if (!on) {
      this.left(sessionId)
      return
    }
    if (this.talkers.has(sessionId) || !this.host.placeOf(sessionId)) return
    this.talkers.set(sessionId, new SignalBudget(VOICE_SIGNAL_LIMITS.perSecond, this.host.now()))
    this.update()
  }

  /** The seat's voice ends: turned off, left, or its connection dropped. */
  left(sessionId: string): void {
    if (!this.talkers.delete(sessionId)) return
    for (const [id, pair] of this.pairs) if (pair.a === sessionId || pair.b === sessionId) this.part(id, pair)
  }

  /** Parts who walked away and introduces who came near. */
  update(): void {
    for (const sessionId of [...this.talkers.keys()]) if (!this.host.placeOf(sessionId)) this.left(sessionId)
    const paired = new Set<string>()
    for (const [id, pair] of this.pairs) {
      if (this.within(pair.a, pair.b, VOICE_PAIRING.leaveTiles)) paired.add(keyOf(pair.a, pair.b))
      else this.part(id, pair)
    }
    const talkers = [...this.talkers.keys()]
    talkers.forEach((a, i) => {
      for (const b of talkers.slice(i + 1)) {
        if (!paired.has(keyOf(a, b)) && this.within(a, b, VOICE_PAIRING.joinTiles)) this.introduce(a, b)
      }
    })
  }

  signal(from: string, raw: unknown): void {
    if (!this.talkers.get(from)?.take(this.host.now())) return
    const signal = parseVoiceSignal(raw)
    const pair = signal && this.pairs.get(signal.pair)
    if (!pair || (pair.a !== from && pair.b !== from)) return
    this.host.send(pair.a === from ? pair.b : pair.a, VOICE_MSG.signal, signal)
  }

  private introduce(a: string, b: string): void {
    const pair = this.host.newPairId()
    this.pairs.set(pair, { a, b })
    this.host.send(a, VOICE_MSG.paired, { pair, sessionId: b, offers: true })
    this.host.send(b, VOICE_MSG.paired, { pair, sessionId: a, offers: false })
  }

  private part(id: string, pair: Pair): void {
    this.pairs.delete(id)
    this.host.send(pair.a, VOICE_MSG.parted, { pair: id })
    this.host.send(pair.b, VOICE_MSG.parted, { pair: id })
  }

  private within(a: string, b: string, tiles: number): boolean {
    const at = this.host.placeOf(a)
    const other = this.host.placeOf(b)
    if (!at || !other || at.area !== other.area) return false
    // The same player in two tabs would only hear their own echo.
    if (at.playerId === other.playerId) return false
    return Math.hypot(at.x - other.x, at.y - other.y) <= tiles
  }
}

function keyOf(a: string, b: string): string {
  return a < b ? `${a} ${b}` : `${b} ${a}`
}
