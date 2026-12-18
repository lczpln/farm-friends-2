import { FARM_MSG, type GaugesMessage, type SkyMessage, type SkyReading, type WeatherGauges } from '@ff2/shared'
import { DEBUG_SKIES, DEBUG_SKY_MINUTE } from '../constants/weather'
import { onRoomMessage, type ListenableRoom } from '../net/onRoomMessage'

/**
 * The sky over the room's point, as the server tells it (#300: on joining and at every new game hour). Make it right
 * after joining, before anything awaits, so the first message is heard. A debug `?tempo=` sky (DEBUG_SKY) replaces
 * the server's on this client only: it is drawn, never sent, and wets nothing (owner 2026-12-16).
 */
export class SkyWatch {
  /** What the server last said; undefined until it has (a room with no weather says nothing: a clear sky). */
  private told: SkyReading | undefined
  private readonly debug: SkyReading | undefined

  constructor(room: ListenableRoom, debugSky?: string) {
    const canned = debugSky ? DEBUG_SKIES[debugSky] : undefined
    this.debug = canned ? { ...canned, temperature: canned.frost > 0 ? -1 : 20, humidity: 0.9 } : undefined
    this.debugMinute = debugSky ? DEBUG_SKY_MINUTE[debugSky] : undefined
    onRoomMessage<SkyMessage>(room, FARM_MSG.sky, (message) => {
      this.told = message.sky
    })
    onRoomMessage<GaugesMessage>(room, FARM_MSG.gauges, (message) => {
      this.gauges = message.gauges
    })
  }

  /** What the farm's weather instruments read (#306): told to the owner on the farm only, undefined elsewhere. */
  gauges: WeatherGauges | undefined

  /** A debug sky's own minute of the day for the morning things (fog, frost, dew), so they show at any hour. */
  readonly debugMinute: number | undefined

  /** Whether a debug `?tempo=` sky is drawn instead of the server's. */
  get isDebug(): boolean {
    return this.debug !== undefined
  }

  /** The sky to draw now. */
  get reading(): SkyReading | undefined {
    return this.debug ?? this.told
  }
}
