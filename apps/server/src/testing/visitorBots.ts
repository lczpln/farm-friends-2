import { Client, type Room, type SeatReservation } from '@colyseus/sdk'
import {
  FARM_MSG,
  FARM_ROOM_JOIN_PATH,
  findPath,
  isFarmSeatReply,
  MOVE_SEND_INTERVAL_MS,
  ROOMS_WS_PATH,
  SECOND_MS,
  WALK_SPEED_TILES_PER_SECOND,
  type CorrectMessage,
  type FarmerView,
  type MoveMessage,
  type Vec2,
} from '@ff2/shared'
import { loadFarmWorlds } from '../rooms/farmWorld'
import { newDevFarmer, sendJson } from './devFarmer'

/** Bots walk a little under the farmer's speed, so the server's step check never puts them back for speed. */
const BOT_SPEED_SHARE = 0.9
const STEP_TILES = (WALK_SPEED_TILES_PER_SECOND * BOT_SPEED_SHARE * MOVE_SEND_INTERVAL_MS) / SECOND_MS
const STATE_WAIT_MS = 10 * SECOND_MS

export interface VisitorBotOptions {
  /** The game server (dev login on, visits allowed). */
  url: string
  /** The client's origin, which the server accepts. */
  origin: string
  /** The farm to visit, by name. */
  farmName: string
  count: number
  /** Ground waypoints (tiles) the bots walk round, each starting at a different one. */
  route: readonly (readonly [number, number])[]
}

/**
 * Visitors with no screen, for the online perf walk: dev players who join a farm room by its name and walk round a
 * route as a player would (moves at the client's rate, along paths around obstacles), so the measured page draws
 * them. They only walk; the server checks their steps as it checks anyone's.
 */
export async function startVisitorBots(options: VisitorBotOptions): Promise<{ stop: () => Promise<void> }> {
  const worlds = await loadFarmWorlds()
  const bots: VisitorBot[] = []
  for (let i = 0; i < options.count; i++) {
    const name = `Bot${i}${Math.random().toString(36).slice(2, 6)}`
    const farmer = await newDevFarmer(options.url, options.origin, name, `Sitio ${name}`)
    const seat = await sendJson(options.url, options.origin, FARM_ROOM_JOIN_PATH, farmer.cookie, {
      visit: options.farmName,
    })
    if (!seat.ok) throw new Error(`bot ${name} could not visit ${options.farmName}: ${seat.status}`)
    const reply: unknown = await seat.json()
    if (!isFarmSeatReply(reply)) throw new Error(`bot ${name} got no farm seat for ${options.farmName}`)
    const client = new Client(`${options.url}${ROOMS_WS_PATH}`)
    const room = await client.consumeSeatReservation(reply.seat as SeatReservation)
    // The visited farm's own map (a rio farm's has the stream), so the bots' paths go round its water.
    const world = worlds.byFile(reply.farmMap)
    bots.push(new VisitorBot(room, (from, to) => findPath(world.map.collision, from, to), options.route, i))
  }
  await Promise.all(bots.map((bot) => bot.ready))
  for (const bot of bots) bot.walk()
  return { stop: async () => void (await Promise.all(bots.map((bot) => bot.stop()))) }
}

class VisitorBot {
  readonly ready: Promise<void>
  private readonly at: Vec2 = { x: 0, y: 0 }
  private path: Vec2[] = []
  private timer: ReturnType<typeof setInterval> | undefined
  private readonly move: MoveMessage = { x: 0, y: 0, facing: 'down', moving: true }

  constructor(
    private readonly room: Room,
    private readonly pathTo: (from: Vec2, to: Vec2) => Vec2[],
    private readonly route: readonly (readonly [number, number])[],
    private waypoint: number,
  ) {
    room.onMessage(FARM_MSG.doc, () => undefined)
    room.onMessage(FARM_MSG.time, () => undefined)
    room.onMessage(FARM_MSG.sky, () => undefined)
    room.onMessage(FARM_MSG.correct, (to: CorrectMessage) => {
      this.at.x = to.x
      this.at.y = to.y
      this.path = []
    })
    this.ready = this.waitForSpawn()
  }

  walk(): void {
    this.timer = setInterval(() => this.step(), MOVE_SEND_INTERVAL_MS)
  }

  async stop(): Promise<void> {
    clearInterval(this.timer)
    await this.room.leave()
  }

  private async waitForSpawn(): Promise<void> {
    const deadline = Date.now() + STATE_WAIT_MS
    while (Date.now() < deadline) {
      const me = (this.room.state as { farmers?: Map<string, FarmerView> }).farmers?.get(this.room.sessionId)
      if (me) {
        this.at.x = me.x
        this.at.y = me.y
        return
      }
      await new Promise((resolve) => setTimeout(resolve, MOVE_SEND_INTERVAL_MS))
    }
    throw new Error('a visitor bot never saw itself in the room')
  }

  private step(): void {
    if (this.path.length === 0) this.nextLeg()
    let left = STEP_TILES
    while (left > 0 && this.path.length > 0) {
      const target = this.path[0]!
      const dx = target.x - this.at.x
      const dy = target.y - this.at.y
      const distance = Math.hypot(dx, dy)
      if (distance <= left) {
        this.at.x = target.x
        this.at.y = target.y
        this.path.shift()
        left -= distance
      } else {
        this.at.x += (dx / distance) * left
        this.at.y += (dy / distance) * left
        left = 0
      }
    }
    this.move.x = this.at.x
    this.move.y = this.at.y
    this.room.send(FARM_MSG.move, this.move)
  }

  private nextLeg(): void {
    this.waypoint = (this.waypoint + 1) % this.route.length
    const [x, y] = this.route[this.waypoint]!
    this.path = this.pathTo(this.at, { x, y })
  }
}
