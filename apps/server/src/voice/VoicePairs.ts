import {
  parseVoiceSignal,
  VOICE_DISTANCE,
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

interface Talker {
  budget: SignalBudget
  place: VoicePlace
  /** An older client attaches its microphone to every peer. Keep those pairs within hearing distance. */
  areaWide: boolean
  links: Map<string, string>
}

interface Pair {
  a: string
  b: string
  generation: number
  retryAt: number
}

/**
 * Connect every voice-enabled seat in the same area. Only the two seats may exchange setup or renew a pair.
 * Setup can include network addresses, so it only lives in memory and is never logged.
 */
export class VoicePairs {
  private readonly talkers = new Map<string, Talker>()
  private readonly pairs = new Map<string, Pair>()
  private readonly unanswered = new Map<string, { at: number; delay: number }>()
  private generation = 0

  constructor(private readonly host: VoiceHost) {}

  /** True if this seat now has voice, including a repeated registration after a missing reply. */
  set(sessionId: string, on: boolean, areaWide = true): boolean {
    if (!on) {
      this.left(sessionId)
      return false
    }
    const place = this.host.placeOf(sessionId)
    if (!place) return false
    if (this.talkers.has(sessionId)) return true
    this.talkers.set(sessionId, {
      budget: new SignalBudget(VOICE_SIGNAL_LIMITS.perSecond, this.host.now()),
      place: { ...place },
      areaWide,
      links: new Map(),
    })
    this.update(sessionId)
    return true
  }

  /** The seat's voice ends: turned off, left, or its connection dropped. */
  left(sessionId: string): void {
    const seat = this.talkers.get(sessionId)
    if (!seat) return
    for (const pair of seat.links.values()) this.part(pair)
    this.talkers.delete(sessionId)
  }

  /** A walk within an area needs no pair checks. Reconcile only new and moved seats against the current snapshot. */
  update(joined?: string): void {
    const changed = new Set<string>()
    if (joined) changed.add(joined)
    for (const [id, seat] of this.talkers) {
      const place = this.host.placeOf(id)
      if (!place) {
        this.left(id)
        continue
      }
      if (!seat.areaWide || place.area !== seat.place.area || place.playerId !== seat.place.playerId) changed.add(id)
      Object.assign(seat.place, place)
    }
    for (const id of changed) {
      const seat = this.talkers.get(id)
      if (!seat) continue
      for (const [otherId, other] of this.talkers) {
        if (id === otherId) continue
        const pair = seat.links.get(otherId)
        if (canPair(seat, seat.place, other, other.place)) {
          if (!pair) this.introduce(otherId, id)
        } else if (pair) this.part(pair)
      }
    }
    // A pair missed by both players has no client to request recovery. Repeat until either responds.
    const now = this.host.now()
    for (const [id, pending] of this.unanswered) {
      if (now < pending.at) continue
      pending.delay = Math.min(pending.delay * 2, VOICE_PAIRING.retryMaxMs)
      pending.at = now + pending.delay
      this.announce(id, this.pairs.get(id)!)
    }
  }

  signal(from: string, raw: unknown): void {
    if (!this.talkers.get(from)?.budget.take(this.host.now())) return
    const signal = parseVoiceSignal(raw)
    const pair = signal && this.pairs.get(signal.pair)
    if (!pair || !this.allowed(pair, from)) return
    this.unanswered.delete(signal.pair)
    this.host.send(pair.a === from ? pair.b : pair.a, VOICE_MSG.signal, signal)
  }

  retry(from: string, id: string): void {
    const now = this.host.now()
    if (!this.talkers.get(from)?.budget.take(now)) return
    const pair = this.pairs.get(id)
    if (!pair || now < pair.retryAt || !this.allowed(pair, from)) return
    this.part(id, true)
    this.introduce(pair.a, pair.b)
  }

  /** The area may have changed since the last room check. Never relay setup across a door. */
  private allowed({ a, b }: Pair, from: string): boolean {
    if (a !== from && b !== from) return false
    const here = this.host.placeOf(a)
    const there = this.host.placeOf(b)
    return !!here && !!there && canPair(this.talkers.get(a)!, here, this.talkers.get(b)!, there)
  }

  private introduce(a: string, b: string): void {
    const pair = this.host.newPairId()
    const seats = { a, b, generation: ++this.generation, retryAt: this.host.now() + VOICE_PAIRING.retryMs }
    this.pairs.set(pair, seats)
    this.talkers.get(a)!.links.set(b, pair)
    this.talkers.get(b)!.links.set(a, pair)
    this.unanswered.set(pair, { at: seats.retryAt, delay: VOICE_PAIRING.retryMs })
    this.announce(pair, seats)
  }

  private announce(pair: string, { a, b, generation }: Pair): void {
    this.host.send(a, VOICE_MSG.paired, { pair, generation, sessionId: b, offers: true })
    this.host.send(b, VOICE_MSG.paired, { pair, generation, sessionId: a, offers: false })
  }

  private part(pair: string, retrying = false): void {
    const { a, b } = this.pairs.get(pair)!
    this.unanswered.delete(pair)
    this.pairs.delete(pair)
    this.talkers.get(a)!.links.delete(b)
    this.talkers.get(b)!.links.delete(a)
    const message = retrying ? { pair, retrying } : { pair }
    this.host.send(a, VOICE_MSG.parted, message)
    this.host.send(b, VOICE_MSG.parted, message)
  }
}

function canPair(a: Talker, at: VoicePlace, b: Talker, other: VoicePlace): boolean {
  if (at.area !== other.area || at.playerId === other.playerId) return false
  return (a.areaWide && b.areaWide) || Math.hypot(at.x - other.x, at.y - other.y) < VOICE_DISTANCE.silentTiles
}
