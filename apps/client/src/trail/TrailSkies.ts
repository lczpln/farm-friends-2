import {
  FARM_MSG,
  TRAIL_MSG,
  type Biome,
  type GaugesMessage,
  type SkyReading,
  type TrailSkiesMessage,
  type WeatherGauges,
} from '@ff2/shared'
import { onRoomMessage, type ListenableRoom } from '../net/onRoomMessage'
import { debugSkyOf } from '../world/SkyWatch'

/**
 * The sky over each biome stretch, as the trail's room last told it (#337): what the biome sign says and what is drawn
 * and heard along the trail (TrailSky). A debug `?tempo=` sky takes the place of all of them.
 */
export class TrailSkies {
  /** What the room last said: another object each time. */
  told: TrailSkiesMessage['skies'] = {}
  /** What the instruments on the player's own farm read (#306). */
  gauges: WeatherGauges | undefined
  readonly debug: ReturnType<typeof debugSkyOf>

  /** Listens at once: the room tells the skies right on joining. */
  constructor(room: ListenableRoom, debugSky?: string) {
    this.debug = debugSkyOf(debugSky)
    onRoomMessage<TrailSkiesMessage>(room, TRAIL_MSG.skies, (message) => {
      this.told = message.skies
    })
    onRoomMessage<GaugesMessage>(room, FARM_MSG.gauges, (message) => {
      this.gauges = message.gauges
    })
  }

  readonly of = (biome: Biome): SkyReading | undefined => this.debug?.reading ?? this.told[biome]
}
