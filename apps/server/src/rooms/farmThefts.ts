import {
  THEFT,
  THEFT_EVENT,
  THEFT_REFUSAL,
  type StolenUnit,
  type TheftEvent,
  type TheftNotice,
  type TheftSource,
} from '@ff2/shared'

/** A timer the room's clock started; cleared when the theft ends early. */
export interface TheftTimer {
  clear(): void
}

/** What the thefts need from their farm room: its clock, the rules on both docs, and who to tell. */
export interface TheftHost {
  later(run: () => void, ms: number): TheftTimer
  /** How long this visitor's bar takes to fill. */
  takeMs(sessionId: string): number
  /** Why this visitor may not start taking from the plot (u, v) now (reach, ripeness, caps), or null. */
  refusal(sessionId: string, u: number, v: number, target?: TheftSource): string | null
  /** The bar filled: the owner's side runs and the thief gets the harvest. Returns what was taken, or why not. */
  take(sessionId: string, u: number, v: number, target?: TheftSource): StolenUnit | string
  /** Tells everyone on the farm. */
  broadcast(notice: TheftNotice): void
  /** Tells the thief alone. */
  tell(sessionId: string, notice: TheftNotice): void
}

interface PendingTheft {
  area: string
  name: string
  target?: TheftSource
  u: number
  v: number
  /** Where the thief stood when the bar started: a step away breaks it. */
  x: number
  y: number
  timer: TheftTimer
}

/**
 * The thefts going on in one farm room (#191): a visitor's bar fills over a ripe harvest for the thief's `theftMsOf`, and moving,
 * leaving or being caught by the owner breaks it. One theft per thief and per plot at a time. The rules live in
 * shared `social/theft`; this only keeps the time.
 */
export class FarmThefts {
  private readonly pending = new Map<string, PendingTheft>()

  constructor(private readonly host: TheftHost) {}

  /** A visitor asks to take from (u, v), standing at `at`. */
  start(
    sessionId: string,
    name: string,
    at: { x: number; y: number; area: string },
    u: number,
    v: number,
    target?: TheftSource,
  ): void {
    const refusal = this.busy(sessionId, u, v, at.area)
      ? THEFT_REFUSAL.busy
      : this.host.refusal(sessionId, u, v, target)
    if (refusal) {
      this.host.tell(sessionId, { event: THEFT_EVENT.refused, area: at.area, sessionId, name, u, v, refusal })
      return
    }
    const takeMs = this.host.takeMs(sessionId)
    const timer = this.host.later(() => this.finish(sessionId), takeMs)
    this.pending.set(sessionId, { area: at.area, name, u, v, target, x: at.x, y: at.y, timer })
    this.host.broadcast({ event: THEFT_EVENT.started, area: at.area, sessionId, name, u, v, takeMs })
  }

  /**
   * The thief stepped: past THEFT.stillTiles from where they started, the bar breaks. Only the distance counts: the
   * client's walk may still say "moving" for a frame after it stopped, which must not break a bar just started.
   */
  moved(sessionId: string, at: { x: number; y: number }): void {
    const theft = this.pending.get(sessionId)
    if (!theft) return
    if (Math.hypot(at.x - theft.x, at.y - theft.y) > THEFT.stillTiles) this.end(sessionId, THEFT_EVENT.stopped)
  }

  /** The thief left the farm (or the connection dropped). */
  left(sessionId: string): void {
    this.end(sessionId, THEFT_EVENT.stopped)
  }

  /** The owner tapped the thief in the act; false when they were not taking anything. */
  caught(sessionId: string): boolean {
    return this.end(sessionId, THEFT_EVENT.caught)
  }

  /** Whether this seat's bar is filling now. */
  isTaking(sessionId: string): boolean {
    return this.pending.has(sessionId)
  }

  private busy(sessionId: string, u: number, v: number, area: string): boolean {
    if (this.pending.has(sessionId)) return true
    for (const theft of this.pending.values()) if (theft.area === area && theft.u === u && theft.v === v) return true
    return false
  }

  private finish(sessionId: string): void {
    const theft = this.pending.get(sessionId)
    if (!theft) return
    this.pending.delete(sessionId)
    const { name, area, u, v } = theft
    // Checked again: the owner may have harvested, or the day's caps filled, while the bar was filling.
    const taken = this.host.take(sessionId, u, v, theft.target)
    if (typeof taken === 'string') {
      this.host.broadcast({ event: THEFT_EVENT.stopped, area, sessionId, name, u, v })
      this.host.tell(sessionId, { event: THEFT_EVENT.refused, area, sessionId, name, u, v, refusal: taken })
      return
    }
    this.host.broadcast({
      event: THEFT_EVENT.done,
      area,
      sessionId,
      name,
      u,
      v,
      itemId: taken.itemId,
      quality: taken.quality,
      qty: taken.qty,
    })
  }

  private end(sessionId: string, event: TheftEvent): boolean {
    const theft = this.pending.get(sessionId)
    if (!theft) return false
    theft.timer.clear()
    this.pending.delete(sessionId)
    this.host.broadcast({ event, area: theft.area, sessionId, name: theft.name, u: theft.u, v: theft.v })
    return true
  }
}
