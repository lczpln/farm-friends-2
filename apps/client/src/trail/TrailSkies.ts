import { TRAIL_MSG, type Biome, type SkyReading, type TrailSkiesMessage } from '@ff2/shared'
import { onRoomMessage, type ListenableRoom } from '../net/onRoomMessage'

/** The sky over each biome stretch, as the trail's room last told it (#337): the biome sign's second line. */
export class TrailSkies {
  private skies: TrailSkiesMessage['skies'] = {}

  /** Listens at once: the room tells the skies right on joining. */
  constructor(room: ListenableRoom) {
    onRoomMessage<TrailSkiesMessage>(room, TRAIL_MSG.skies, (message) => {
      this.skies = message.skies
    })
  }

  of(biome: Biome): SkyReading | undefined {
    return this.skies[biome]
  }
}
