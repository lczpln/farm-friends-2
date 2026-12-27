import {
  FARM_MSG,
  VISIBLE_RAIN_MM,
  RAIN_WETS_FROM_MM,
  skyScenes,
  TRAIL_MSG,
  trailSkyPoint,
  skyAlong,
  TRAIL_SKY_STEP,
  type TrailStretch,
  type Biome,
  type SkyMessage,
  type SkyReading,
  type TheftScene,
  type WeatherForecast,
  type TrailSkiesMessage,
  type WorldPoint,
} from '@ff2/shared'
import type { Client } from '@colyseus/core'

/** How often a room checks whether the sky has moved on to a new game hour. */
export const SKY_CHECK_MS = 30_000

/** What a room needs of the world sky (the `WeatherService`, or a fake in tests). */
export interface SkySource {
  /** The game hour the sky is at; it changes once an hour. */
  readonly hour: number
  readonly forecast?: WeatherForecast
  skyAt: (point: WorldPoint) => SkyReading
  /** The kept forecast's chance of rain in the next hours at a point (0 to 1), undefined before the first forecast. */
  rainChanceAt: (point: WorldPoint) => number | undefined
}

/**
 * Tells a room's players a reading of the sky: once on joining and again whenever the sky moves on to a new game
 * hour. Rooms without a weather source (tests) tell nothing.
 */
class HourlySkyFeed<Message> {
  private lastHour: number

  constructor(
    private readonly source: SkySource | undefined,
    private readonly type: string,
    private readonly read: (source: SkySource) => Message,
  ) {
    this.lastHour = source?.hour ?? Number.NEGATIVE_INFINITY
  }

  /** Sends the current sky to a player who just joined. */
  join(client: Pick<Client, 'send'>): void {
    if (this.source) client.send(this.type, this.read(this.source))
  }

  /** Called every so often by the room: broadcasts only when a new game hour has begun. */
  tick(broadcast: (type: string, message: Message) => void): void {
    if (!this.source || this.source.hour === this.lastHour) return
    this.lastHour = this.source.hour
    broadcast(this.type, this.read(this.source))
  }
}

/** The sky at the room's point (a farm, the village). */
export class SkyFeed extends HourlySkyFeed<SkyMessage> {
  constructor(
    private readonly sky: SkySource | undefined,
    private readonly point: WorldPoint,
  ) {
    super(sky, FARM_MSG.sky, (source) => ({ hour: source.hour, sky: source.skyAt(point) }))
  }

  readingAt(): SkyReading | undefined {
    return this.sky?.skyAt(this.point)
  }

  /** Whether it rains at the room's point now (#305: the fish bite sooner); never without a sky. */
  isRaining(threshold: number = RAIN_WETS_FROM_MM): boolean {
    return (this.sky?.skyAt(this.point).rainMm ?? 0) >= threshold
  }

  /** Publish an hour change before resolving a cast, even between the room's scheduled checks. */
  rainForCast(broadcast: (type: string, message: SkyMessage) => void): boolean {
    this.tick(broadcast)
    return this.isRaining(VISIBLE_RAIN_MM)
  }

  /** What the sky adds to a theft now, for Danilo's letter; nothing without a sky. */
  theftScenes(): TheftScene[] {
    return this.sky ? skyScenes(this.sky.skyAt(this.point)) : []
  }
}

/** The sky over each biome stretch of a trail (#337), read at the corridor's point for that stretch. */
export class TrailSkyFeed extends HourlySkyFeed<TrailSkiesMessage> {
  constructor(
    private readonly sky: SkySource | undefined,
    biomes: readonly Biome[],
    private readonly stretches: readonly TrailStretch[] = [],
  ) {
    super(sky, TRAIL_MSG.skies, (sky) => ({
      hour: sky.hour,
      skies: Object.fromEntries(biomes.map((biome) => [biome, sky.skyAt(trailSkyPoint(biome))])),
    }))
  }

  readingAt(u: number): SkyReading | undefined {
    const position = Math.round(u / TRAIL_SKY_STEP) * TRAIL_SKY_STEP
    return skyAlong(this.stretches, (biome) => this.sky?.skyAt(trailSkyPoint(biome)), position)
  }
}
