import { schema, t } from '@colyseus/schema'
import {
  checkPlace,
  expectsShoal,
  knowsPandoraClue,
  advanceCauso,
  PANDORA,
  RIVER_WITNESS,
  executeFarmCommand,
  FARM_COMMAND,
  FARM_MSG,
  HORSE_REFUSAL,
  isDoneOnFoot,
  isVisitorCommand,
  MALFORMED_COMMAND_REFUSAL,
  MAP_ID,
  parsePlayerCommand,
  POSITION_SLACK_TILES,
  RIVER_POINT,
  RIVER_SPAWN,
  RIVER_SPOT,
  TRAVEL_MSG,
  PLAYER_GROUP_MAX,
  type AppliedCommand,
  type CollisionGrid,
  type PlayerDoc,
  type RefusedMessage,
  type TimeReply,
  type Vec2,
  type VisitorCommand,
} from '@ff2/shared'
import { CastLines } from './castLines'
import type { FarmRoomDeps } from './FarmRoom'
import { FarmerState } from './FarmRoomState'
import { HorseState } from './HorseState'
import { MapRoom, type Place, type SeatClient } from './MapRoom'
import { SkyFeed } from './skyFeed'
import { answerTravel } from './travel'
import { isRecord } from './walking'
import { openRoomVoice } from '../voice/roomVoice'

type RiverRoomDeps = Pick<FarmRoomDeps, 'store' | 'maps' | 'now' | 'random' | 'notices' | 'weather'>
const RiverRoomState = schema({ farmers: t.map(FarmerState), horses: t.map(HorseState) }, 'RiverRoom')

/**
 * A copy of the Rio da estrada (#275): the public river past the farm's bridge, where players walk and fish side by
 * side. Fishing runs the farm's own rules (cast, reel) on each player's doc at the public spot; the server decides the
 * bite, replays the fight and shows everyone in the room each other's lines (`CastLines`). No NPCs, open at all hours.
 */
export abstract class RiverRoom extends MapRoom<InstanceType<typeof RiverRoomState>> {
  protected abstract override readonly deps: RiverRoomDeps
  override maxClients = PLAYER_GROUP_MAX
  override state = new RiverRoomState()
  /** The sky over the river, told to everyone on it. */
  private sky!: SkyFeed
  private readonly atBridge = new WeakSet<SeatClient>()
  private readonly lines = new CastLines(
    this,
    () => this.deps.maps.river,
    () => this.deps.now(),
  )

  override onCreate(): void {
    this.sky = new SkyFeed(this.deps.weather, RIVER_POINT)
    this.watchSky(this.sky, () => this.sky.tick((type, message) => this.broadcast(type, message)))
    this.voice = openRoomVoice(this, this.state.farmers, this.deps)
    this.openHorses(MAP_ID.river, this.state.horses)
    this.onMessage(FARM_MSG.move, (client, message) => this.onMove(client, message))
    this.onMessage(FARM_MSG.command, (client, message) => this.onCommand(client, message))
    this.onMessage(FARM_MSG.hooked, (client) => this.lines.hooked(client))
    this.onMessage(RIVER_WITNESS, (client) => this.onWitness(client))
    this.onMessage(TRAVEL_MSG.travel, (client, message) => this.onTravel(client, message))
    this.onMessage(FARM_MSG.time, (client, message) => this.onTime(client, message))
  }

  protected override arrivalOf({ location: { mapId, x, y } }: PlayerDoc): Place {
    if (mapId !== MAP_ID.river) throw new Error('Not on the river')
    return { area: mapId, x, y }
  }

  protected override collisionOf(): CollisionGrid {
    return this.deps.maps.river.collision
  }

  protected override entranceOf(): Vec2 {
    return this.deps.maps.river.spawns.get(RIVER_SPAWN.fromFarm)!
  }

  protected override seated(client: SeatClient, doc: PlayerDoc, before: FarmerState | undefined): void {
    if (expectsShoal(doc, this.entranceOf())) this.atBridge.add(client)
    super.seated(client, doc, before)
  }

  private onWitness(client: SeatClient): void {
    const seat = client.userData
    if (!seat || seat.traveled || seat.replaced || !this.atBridge.delete(client)) return
    const doc = this.deps.store.getPlayer(seat.auth.playerId)
    if (
      !doc ||
      doc.location.mapId !== MAP_ID.river ||
      !knowsPandoraClue(doc) ||
      doc.story.seen.includes(PANDORA.witnessed)
    )
      return
    if (!advanceCauso(doc, 'pandora', PANDORA.witnessed)) return
    this.deps.store.markPlayerDirty(doc.id)
  }

  protected override waits(client: SeatClient): void {
    this.lines.pulledIn(client)
  }

  protected override mounted(client: SeatClient): void {
    this.lines.pulledIn(client)
  }

  /** The sky comes with the doc. */
  protected override sendDoc(client: SeatClient, doc: PlayerDoc): void {
    super.sendDoc(client, doc)
    this.sky.join(client)
  }

  private onMove(client: SeatClient, message: unknown): void {
    const farmer = this.state.farmers.get(client.sessionId)
    if (!farmer) return
    this.takeStep(client, farmer, message)
    this.lines.moved(client)
  }

  /** Commands come in order like on a farm (seq); only fishing and changing rod or bait is done here, on the player's own doc. */
  private onCommand(client: SeatClient, message: unknown): void {
    const farmer = this.state.farmers.get(client.sessionId)
    const seat = client.userData
    if (!farmer || !seat || seat.traveled || !isRecord(message) || !isSeq(message.seq)) return
    if (message.seq <= seat.lastSeq) return
    const doc = this.deps.store.getPlayer(seat.auth.playerId)
    if (!doc || doc.location.mapId !== MAP_ID.river) return
    // A gap means some were lost: the client starts again from the doc and sends what the server never took.
    if (message.seq !== seat.lastSeq + 1) return this.sendDoc(client, doc)
    const parsed = parsePlayerCommand(message.command)
    if (!parsed || !isVisitorCommand(parsed)) return this.refuse(client, doc, seat.lastSeq, MALFORMED_COMMAND_REFUSAL)
    seat.lastSeq = message.seq
    if (farmer.riding && isDoneOnFoot(parsed.type)) return this.refuse(client, doc, message.seq, HORSE_REFUSAL.onHorse)
    const placeRefusal = checkPlace(this.deps.maps.river, farmer, parsed, POSITION_SLACK_TILES)
    if (placeRefusal) return this.refuse(client, doc, message.seq, placeRefusal)
    // The sky over the water is the server's to read (#305): a cast in the rain gets a bite sooner.
    const command: VisitorCommand =
      parsed.type === FARM_COMMAND.cast
        ? { ...parsed, rain: this.sky.rainForCast((type, sky) => this.broadcast(type, sky)) }
        : parsed
    const state = { doc, ground: this.deps.maps.riverGround.clone(), spot: RIVER_SPOT }
    const { outcome, applied } = executeFarmCommand(state, command, this.deps.now(), message.seq, this.deps.random)
    if (outcome.refusal) return this.refuse(client, doc, message.seq, outcome.refusal)
    this.deps.store.markPlayerDirty(doc.id)
    client.send(FARM_MSG.applied, applied satisfies AppliedCommand)
    if (command.type === FARM_COMMAND.cast) this.lines.cast(client, outcome.cast!, command, doc.tools)
    else if (command.type === FARM_COMMAND.reel) this.lines.ended(client, outcome.catch!)
  }

  /** A refusal carries the player's whole doc, to start again from. */
  private refuse(client: SeatClient, doc: PlayerDoc, seq: number, refusal: string): void {
    client.send(FARM_MSG.refused, { seq, refusal, doc, serverTime: this.deps.now() } satisfies RefusedMessage)
  }

  private onTravel(client: SeatClient, message: unknown): void {
    const farmer = this.state.farmers.get(client.sessionId)
    const reply = answerTravel(this.deps.store, this.deps.maps, this.deps.maps.river, client.userData, farmer, message)
    this.answerDoor(client, reply)
  }

  private onTime(client: SeatClient, message: unknown): void {
    if (!isRecord(message) || typeof message.clientTime !== 'number') return
    client.send(FARM_MSG.time, { clientTime: message.clientTime, serverTime: this.deps.now() } satisfies TimeReply)
  }
}

/** Binds the room to the server's store, maps and clock (Colyseus builds rooms with no arguments). */
export function riverRoomWith(deps: RiverRoomDeps): new () => RiverRoom {
  return class BoundRiverRoom extends RiverRoom {
    protected readonly deps = deps
  }
}

function isSeq(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value > 0
}
