import type { MapSchema } from '@colyseus/schema'
import {
  BITE_WINDOW_MS,
  ESCAPE,
  FARM_MSG,
  floatPlace,
  readCastView,
  REEL_EARLY_SLACK_MS,
  type CastCommand,
  type CastLine,
  type CastView,
  type CatchResult,
  type GameMap,
  type LineEnd,
  type PlayerDoc,
} from '@ff2/shared'
import type { FarmerState } from './FarmRoomState'
import type { SeatClient } from './MapRoom'

/** The room whose anglers the others see. */
interface AnglersRoom {
  state: { farmers: MapSchema<FarmerState> }
  clients: Iterable<SeatClient>
}

/** The ways out of a fish that was on the hook: the others see it leap away. */
const SEEN_ESCAPES: ReadonlySet<string | undefined> = new Set([ESCAPE.fought, ESCAPE.bagFull])

/**
 * What the others on a map see of whoever fishes there (Lucas 2026-12-26: they stood still, alone): the line lies in
 * the farmer's state while it is in the water, so whoever arrives sees it too, and how it came in goes as a message.
 * Looks only: the fishing rules run on the angler's doc.
 */
export class CastLines {
  constructor(
    private readonly room: AnglersRoom,
    private readonly mapOf: () => GameMap,
    private readonly now: () => number,
    /** A fish came in: a map with fishing water has to say what it does with that (`MapRoom.countCatch`). */
    private readonly onLanded: (client: SeatClient, caught: CatchResult) => void,
  ) {}

  /** The server took the cast. */
  cast(
    { sessionId }: SeatClient,
    { castAt, biteAt }: CastLine,
    { float }: CastCommand,
    tools: PlayerDoc['tools'],
  ): void {
    const farmer = this.room.state.farmers.get(sessionId)
    if (!farmer) return
    const { x, y } = floatPlace(this.mapOf(), farmer, float)
    // The last report of the walk to the bank may still say they move.
    farmer.moving = false
    farmer.tools = JSON.stringify(tools.tiers)
    farmer.cast = JSON.stringify({ x, y, castAt, biteAt, hooked: false } satisfies CastView)
  }

  /** The angler says the fish is on the hook: believed only around the bite. The reel is what decides. */
  hooked({ sessionId }: SeatClient): void {
    const farmer = this.room.state.farmers.get(sessionId)
    const view = farmer && readCastView(farmer.cast)
    if (!view || view.hooked) return
    const sinceBite = this.now() - view.biteAt
    if (sinceBite < -REEL_EARLY_SLACK_MS || sinceBite > BITE_WINDOW_MS + REEL_EARLY_SLACK_MS) return
    farmer.cast = JSON.stringify({ ...view, hooked: true } satisfies CastView)
  }

  /** The angler reeled in. */
  ended(client: SeatClient, caught: CatchResult): void {
    const { fishId, landed, sizeCm, escape } = caught
    if (landed) this.onLanded(client, caught)
    const { farmers } = this.room.state
    const area = farmers.get(client.sessionId)?.area
    this.pulledIn(client)
    if (!landed && !SEEN_ESCAPES.has(escape)) return
    const end: LineEnd = { sessionId: client.sessionId, fishId, ...(landed ? { sizeCm } : {}) }
    for (const peer of this.room.clients) {
      const isWatching = peer.sessionId !== client.sessionId && farmers.get(peer.sessionId)?.area === area
      if (isWatching) peer.send(FARM_MSG.lineEnd, end)
    }
  }

  /** A step takes the line out of the water. */
  moved(client: SeatClient): void {
    if (this.room.state.farmers.get(client.sessionId)?.moving) this.pulledIn(client)
  }

  /** The line is out of the water, with nothing on it to show. */
  pulledIn({ sessionId }: SeatClient): void {
    const farmer = this.room.state.farmers.get(sessionId)
    if (farmer?.cast) farmer.cast = ''
  }
}
