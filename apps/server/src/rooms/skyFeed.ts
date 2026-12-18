import { FARM_MSG, RAIN_WETS_FROM_MM, type SkyMessage, type SkyReading, type WorldPoint } from '@ff2/shared'
import type { Client } from '@colyseus/core'

/** How often a room checks whether the sky has moved on to a new game hour. */
export const SKY_CHECK_MS = 30_000

/** What a room needs of the world sky (the `WeatherService`, or a fake in tests). */
export interface SkySource {
  /** The game hour the sky is at; it changes once an hour. */
  readonly hour: number
  skyAt: (point: WorldPoint) => SkyReading
}

/**
 * Tells a room's players the sky at the room's point: once on joining and again whenever the sky moves on to a new
 * game hour. Rooms without a weather source (tests) tell nothing.
 */
export class SkyFeed {
  private lastHour: number

  constructor(
    private readonly source: SkySource | undefined,
    private readonly point: WorldPoint,
  ) {
    this.lastHour = source?.hour ?? Number.NEGATIVE_INFINITY
  }

  private message(): SkyMessage | undefined {
    if (!this.source) return undefined
    return { hour: this.source.hour, sky: this.source.skyAt(this.point) }
  }

  /** Whether it rains at the room's point now (#305: the fish bite sooner); never without a sky. */
  isRaining(): boolean {
    return (this.source?.skyAt(this.point).rainMm ?? 0) >= RAIN_WETS_FROM_MM
  }

  /** Sends the current sky to a player who just joined. */
  join(client: Pick<Client, 'send'>): void {
    const message = this.message()
    if (message) client.send(FARM_MSG.sky, message)
  }

  /** Called every so often by the room: broadcasts only when a new game hour has begun. */
  tick(broadcast: (type: string, message: SkyMessage) => void): void {
    if (!this.source || this.source.hour === this.lastHour) return
    this.lastHour = this.source.hour
    const message = this.message()
    if (message) broadcast(FARM_MSG.sky, message)
  }
}
