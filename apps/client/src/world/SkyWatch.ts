import { FARM_MSG, type GaugesMessage, type SkyMessage, type SkyReading, type WeatherGauges } from '@ff2/shared'
import { DEBUG_SKIES, DEBUG_SKY_MINUTE } from '../constants/weather'
import { onRoomMessage, type ListenableRoom } from '../net/onRoomMessage'
import { weatherKindOf, type SkyShade } from './weatherLook'

/** The sky a place draws and sounds (Weather, WeatherSounds): the room's one sky (SkyWatch), or the trail's many (TrailSky). */
export interface DrawnSky {
  /** The sky to draw now, the same object until it changes; undefined until the server has told any (a clear sky). */
  readonly reading: SkyReading | undefined
  /** How it shades the light, where that is not simply the reading's own (the trail: a storm darkens it from afar). */
  readonly shade?: SkyShade
  /** A debug sky's own minute of the day for the morning things (fog, frost, dew), so they show at any hour. */
  readonly debugMinute: number | undefined
  /** Whether a debug `?tempo=` sky is drawn instead of the server's. */
  readonly isDebug: boolean
  /** How far off its storm is, 0 overhead to 1 far: no lightning falls nearer than that. Undefined: no storm. */
  readonly stormAway: number | undefined
}

/** Rain that is not the same all over the view: the trail's, tile by tile. */
export interface RainByPlace {
  /** The heaviest of it (mm/h). */
  readonly heaviestMm: number
  /** How hard it rains on a point of the ground (world px), in mm/h. */
  mmAt(x: number, y: number): number
}

/** A debug `?tempo=` sky and its minute of the day, undefined for no such sky. */
export function debugSkyOf(name: string | undefined): { reading: SkyReading; minute: number | undefined } | undefined {
  const canned = name === undefined ? undefined : DEBUG_SKIES[name]
  if (name === undefined || !canned) return undefined
  const reading = { ...canned, temperature: canned.frost > 0 ? -1 : 20, humidity: 0.9 }
  return { reading, minute: DEBUG_SKY_MINUTE[name] }
}

/**
 * The sky over the room's point, as the server tells it (#300: on joining and at every new game hour). Make it right
 * after joining, before anything awaits, so the first message is heard. A debug `?tempo=` sky (DEBUG_SKY) replaces
 * the server's on this client only: it is drawn, never sent, and wets nothing (owner 2026-12-16).
 */
export class SkyWatch implements DrawnSky {
  /** What the server last said; undefined until it has (a room with no weather says nothing: a clear sky). */
  private told: SkyReading | undefined
  private readonly debug: ReturnType<typeof debugSkyOf>

  constructor(room: ListenableRoom, debugSky?: string) {
    this.debug = debugSkyOf(debugSky)
    onRoomMessage<SkyMessage>(room, FARM_MSG.sky, (message) => {
      this.told = message.sky
    })
    onRoomMessage<GaugesMessage>(room, FARM_MSG.gauges, (message) => {
      this.gauges = message.gauges
    })
  }

  /** What the farm's weather instruments read (#306): told to the owner on the farm only, undefined elsewhere. */
  gauges: WeatherGauges | undefined

  get debugMinute(): number | undefined {
    return this.debug?.minute
  }

  get isDebug(): boolean {
    return this.debug !== undefined
  }

  get reading(): SkyReading | undefined {
    return this.debug?.reading ?? this.told
  }

  get stormAway(): number | undefined {
    return this.reading && weatherKindOf(this.reading) === 'tempestade' ? 0 : undefined
  }
}
