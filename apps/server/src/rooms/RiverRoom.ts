import { schema, t } from '@colyseus/schema'
import {
  checkPlace,
  BREJO_MSG,
  BREJO_SPOT,
  brejoTideAt,
  deckGrid,
  riverGrid,
  onRiverCrossing,
  onRiverStones,
  riverOpen,
  BREJO_CROSSING,
  swamped,
  settleFlood,
  payRescue,
  type PaidRescue,
  bedside,
  CLINIC_BED,
  DEED,
  doctorAt,
  NPC_TALK_REACH_TILES,
  takeAcupuncture,
  villagerMoments,
  WILSO,
  type Treated,
  type WilsoSaid,
  gatherBrejo,
  gainBetween,
  marshDepth,
  tideFront,
  type BrejoGathered,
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
  type HorseGround,
  type PlayerDoc,
  type RefusedMessage,
  type TimeReply,
  type Vec2,
  type VisitorCommand,
} from '@ff2/shared'
import { CastLines } from './castLines'
import type { FarmRoomDeps } from './FarmRoom'
import { mealDeed } from './farmDeeds'
import { FarmerState } from './FarmRoomState'
import { HorseState } from './HorseState'
import { MapRoom, type Place, type SeatClient } from './MapRoom'
import { SkyFeed } from './skyFeed'
import { answerTravel } from './travel'
import { isFreeSpot, isRecord } from './walking'
import { openRoomVoice } from '../voice/roomVoice'

type RiverArea = typeof MAP_ID.river | typeof MAP_ID.brejo | typeof MAP_ID.clinic
type RiverRoomDeps = Pick<FarmRoomDeps, 'store' | 'maps' | 'now' | 'random' | 'notices' | 'weather'>
const RiverRoomState = schema({ farmers: t.map(FarmerState), horses: t.map(HorseState) }, 'RiverRoom')

/**
 * A copy of the Rio da estrada (#275): the public river past the farm's bridge, where players walk and fish side by
 * side. Fishing runs the farm's own rules (cast, reel) on each player's doc at the public spot; the server decides the
 * bite, replays the fight and shows everyone in the room each other's lines (`CastLines`). No NPCs, open at all hours.
 */
export abstract class RiverRoom extends MapRoom<InstanceType<typeof RiverRoomState>> {
  protected abstract override readonly deps: RiverRoomDeps
  protected abstract readonly area: RiverArea
  private get map() {
    const { river, brejo, clinic } = this.deps.maps
    return this.area === MAP_ID.river ? river : this.area === MAP_ID.brejo ? brejo : clinic
  }
  private waterline?: number
  private closesAt?: number
  private crossing?: CollisionGrid
  private front?: { depth: number; grid: CollisionGrid }
  override maxClients = PLAYER_GROUP_MAX
  override state = new RiverRoomState()
  /** The sky over the river, told to everyone on it. */
  private sky!: SkyFeed
  private readonly atBridge = new WeakSet<SeatClient>()
  private readonly lines = new CastLines(
    this,
    () => this.map,
    () => this.deps.now(),
    (client, caught) => this.countCatch(client, caught),
  )

  override onCreate(): void {
    this.sky = new SkyFeed(this.deps.weather, RIVER_POINT)
    if (this.area !== MAP_ID.clinic) {
      // A single check per room. Inspect seats only when the front takes another tile
      // or when a new window starts (including a test clock jumping past a flood).
      this.clock.setInterval(() => this.advanceWater(), 250)
      this.watchSky(this.sky, () => this.sky.tick((type, message) => this.broadcast(type, message)))
    }
    this.onMessage(BREJO_MSG.gather, (client, message) => this.gather(client, message))
    this.onMessage(BREJO_MSG.readRescue, (client) => {
      if (this.area !== MAP_ID.clinic || !this.canAct(client)) return
      const doc = this.deps.store.getPlayer(client.userData!.auth.playerId)
      if (!doc || doc.location.mapId !== this.area) return
      const receipt = doc.rescue
      const charge = payRescue(doc)
      if (receipt) this.deps.store.markPlayerDirty(doc.id)
      client.send(BREJO_MSG.paidRescue, {
        charge,
        doc,
        serverTime: this.deps.now(),
        answeredSeq: client.userData!.lastSeq,
      } satisfies PaidRescue)
    })
    this.onMessage(BREJO_MSG.talk, (client) => this.onTalk(client))
    this.onMessage(BREJO_MSG.acupuncture, (client) => this.onAcupuncture(client))
    this.voice = openRoomVoice(this, this.state.farmers, this.deps)
    if (this.area === MAP_ID.river) this.openHorses(this.area, this.state.horses)
    this.onMessage(FARM_MSG.move, (client, message) => this.onMove(client, message))
    this.onMessage(FARM_MSG.command, (client, message) => this.onCommand(client, message))
    this.onMessage(FARM_MSG.hooked, (client) => {
      if (this.canAct(client)) this.lines.hooked(client)
    })
    this.onMessage(RIVER_WITNESS, (client) => this.onWitness(client))
    this.onMessage(TRAVEL_MSG.travel, (client, message) => this.onTravel(client, message))
    this.onMessage(FARM_MSG.time, (client, message) => this.onTime(client, message))
  }

  /** The doc of someone in the clinic within reach of a spot, once their rescue is settled. */
  private patientNear(client: SeatClient, spot: Readonly<Vec2>): PlayerDoc | undefined {
    const farmer = this.state.farmers.get(client.sessionId)
    if (this.area !== MAP_ID.clinic || !farmer || !this.canAct(client)) return undefined
    if (Math.hypot(farmer.x - spot.x, farmer.y - spot.y) > NPC_TALK_REACH_TILES) return undefined
    const doc = this.deps.store.getPlayer(farmer.playerId)
    return doc?.rescue ? undefined : doc
  }

  private onTalk(client: SeatClient): void {
    const doc = this.patientNear(client, doctorAt)
    if (!doc) return
    const now = this.deps.now()
    const moments = villagerMoments(doc, now, { raining: false, frost: false })
    const line = WILSO.next(doc.story.seen, now, moments)
    this.deps.store.markPlayerDirty(doc.id)
    client.send(BREJO_MSG.said, { line } satisfies WilsoSaid)
  }

  private onAcupuncture(client: SeatClient): void {
    const doc = this.patientNear(client, bedside)
    if (!doc) return
    const now = this.deps.now()
    const session = takeAcupuncture(doc, now)
    if ('charge' in session) {
      this.deps.store.markPlayerDirty(doc.id)
      const bed = this.map.pieces.find(({ piece }) => piece === CLINIC_BED)!
      this.showDeed(client, { action: DEED.acupuncture, at: bed.position, pieceId: bed.id })
    }
    client.send(BREJO_MSG.treated, {
      charge: 0,
      ...session,
      doc,
      serverTime: now,
      answeredSeq: client.userData!.lastSeq,
    } satisfies Treated)
  }

  private advanceWater() {
    const tide = brejoTideAt(this.deps.now())
    let depth = Math.min(marshDepth + 1, Math.ceil(tideFront(tide)))
    if (this.area === MAP_ID.river) {
      const { near, far, count } = BREJO_CROSSING
      depth = count
      if (tide.phase === 'rising' && !riverOpen(tide)) {
        while (depth > 0 && swamped(tide, near - ((depth - 0.5) * (near - far)) / count, near, far, count)) depth--
      }
    }
    const front = tide.canEnter ? depth : -1
    if (this.waterline === front && this.closesAt === tide.closesAtMs) return
    this.waterline = front
    this.closesAt = tide.closesAtMs
    for (const client of this.clients) this.canAct(client)
  }

  protected override arrivalOf({ location: { mapId, x, y } }: PlayerDoc): Place {
    if (mapId !== this.area) throw new Error('Not on this map')
    return { area: mapId, x, y }
  }

  protected override freePlace(at: Place): Place {
    // Never slide a returning player out of the wave while their reserved seat is connecting.
    // Recheck their actual position in sendDoc, before accepting any action.
    if (this.area === MAP_ID.brejo && isFreeSpot(this.map.collision, at)) return at
    if (this.area === MAP_ID.river && onRiverCrossing(at.x, at.y)) {
      if (isFreeSpot((this.crossing ??= riverGrid(this.map, true)), at)) return at
    }
    return super.freePlace(at)
  }

  protected override collisionOf(): CollisionGrid {
    if (this.area === MAP_ID.clinic) return this.map.collision
    const tide = brejoTideAt(this.deps.now())
    if (this.area === MAP_ID.river)
      return riverOpen(tide) ? (this.crossing ??= riverGrid(this.map, true)) : this.map.collision
    if (tide.phase === 'low') return this.map.collision
    // The water takes one complete diagonal of cells at a time.
    const depth = tide.canEnter ? Math.min(marshDepth + 1, Math.ceil(tideFront(tide))) : 0
    if (this.front?.depth !== depth) this.front = { depth, grid: deckGrid(tide) }
    return this.front.grid
  }

  /** A horse stays on the banks, whatever the tide: the stones of the crossing are for feet only. */
  protected override horseGround(): HorseGround {
    return { grid: this.map.collision }
  }

  protected override entranceOf(): Vec2 {
    return this.map.spawns.get(this.area === MAP_ID.river ? RIVER_SPAWN.fromFarm : 'entrada')!
  }

  protected override seated(client: SeatClient, doc: PlayerDoc, before: FarmerState | undefined): void {
    if (this.area === MAP_ID.river && expectsShoal(doc, this.entranceOf())) this.atBridge.add(client)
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
    if (this.area !== MAP_ID.clinic && !this.canAct(client)) {
      // A stone may sink between reserving the seat and opening its socket.
      // The loading scene still needs its initial doc to follow the rescue.
      if (doc.rescue && doc.location.mapId === MAP_ID.clinic) super.sendDoc(client, doc)
      return
    }
    super.sendDoc(client, doc)
    if (this.area !== MAP_ID.clinic) this.sky.join(client)
  }

  /** Stop all actions at the same instant as the tide, even between room ticks. */
  protected override canAct(client: SeatClient): boolean {
    const seat = client.userData
    if (!seat || seat.traveled || seat.replaced) return false
    const doc = this.deps.store.getPlayer(seat.auth.playerId)
    if (!doc) return false
    if (this.area === MAP_ID.clinic) return doc.location.mapId === this.area
    const rescue = doc.location.mapId === this.area ? settleFlood(doc, this.deps.now()) : doc.rescue
    if (!rescue) return doc.location.mapId === this.area
    this.leaveHorse(client)
    seat.traveled = true
    this.lines.pulledIn(client)
    const farmer = this.state.farmers.get(client.sessionId)
    if (farmer) {
      farmer.moving = false
      farmer.area = MAP_ID.clinic
    }
    this.deps.store.markPlayerDirty(doc.id)
    client.send(BREJO_MSG.rescued, rescue)
    return false
  }

  private gather(client: SeatClient, message: unknown) {
    if (this.area !== MAP_ID.brejo || !isRecord(message) || typeof message.id !== 'number' || !this.canAct(client))
      return
    const seat = client.userData!
    const doc = this.deps.store.getPlayer(seat.auth.playerId)!
    const serverTime = this.deps.now()
    const before = { ...doc.progress }
    const refusal = gatherBrejo(
      doc,
      message.id,
      serverTime,
      this.sky.rainForCast((type, sky) => this.broadcast(type, sky)),
    )
    const xpGain = refusal ? null : gainBetween(before, doc.progress)
    if (!refusal) this.deps.store.markPlayerDirty(doc.id)
    client.send(BREJO_MSG.gathered, {
      id: message.id,
      doc,
      answeredSeq: seat.lastSeq,
      serverTime,
      ...(refusal && { refusal }),
      ...(xpGain && { xpGain }),
    } satisfies BrejoGathered)
  }

  private onMove(client: SeatClient, message: unknown): void {
    const farmer = this.state.farmers.get(client.sessionId)
    if (!farmer || !this.canAct(client)) return
    const now = this.deps.now()
    const atCrossing = this.area === MAP_ID.river && onRiverCrossing(farmer.x, farmer.y)
    // After entry closes, allow only the walk back toward the dry bank.
    const retreat =
      atCrossing &&
      !riverOpen(brejoTideAt(now)) &&
      isRecord(message) &&
      typeof message.y === 'number' &&
      message.y >= farmer.y
    const grid = retreat ? (this.crossing ??= riverGrid(this.map, true)) : this.collisionOf()
    const result = this.takeStep(client, farmer, message, grid)
    const onStones = this.area === MAP_ID.river && onRiverStones(farmer.x, farmer.y)
    if (result === 'moved' && (this.area === MAP_ID.brejo || atCrossing || onStones)) {
      const doc = this.deps.store.getPlayer(farmer.playerId)!
      if (this.area === MAP_ID.river) {
        if (onStones) doc.brejoEnteredAt ??= now
        else delete doc.brejoEnteredAt
      }
      this.keepPlace(client)
    }
    this.lines.moved(client)
  }

  /** Commands come in order like on a farm (seq): only what a visitor may do, on the player's own doc. The clinic has no water. */
  private onCommand(client: SeatClient, message: unknown): void {
    const farmer = this.state.farmers.get(client.sessionId)
    const seat = client.userData
    if (!this.canAct(client) || !farmer || !seat || seat.traveled || !isRecord(message) || !isSeq(message.seq)) return
    if (message.seq <= seat.lastSeq) return
    const doc = this.deps.store.getPlayer(seat.auth.playerId)
    if (!doc || doc.location.mapId !== this.area) return
    // A gap means some were lost: the client starts again from the doc and sends what the server never took.
    if (message.seq !== seat.lastSeq + 1) return this.sendDoc(client, doc)
    const parsed = parsePlayerCommand(message.command)
    if (!parsed || !isVisitorCommand(parsed)) return this.refuse(client, doc, seat.lastSeq, MALFORMED_COMMAND_REFUSAL)
    seat.lastSeq = message.seq
    if (farmer.riding && isDoneOnFoot(parsed.type)) return this.refuse(client, doc, message.seq, HORSE_REFUSAL.onHorse)
    const placeRefusal = checkPlace(this.map, farmer, parsed, POSITION_SLACK_TILES)
    if (placeRefusal) return this.refuse(client, doc, message.seq, placeRefusal)
    // The sky over the water is the server's to read (#305): a cast in the rain gets a bite sooner.
    const command: VisitorCommand =
      parsed.type === FARM_COMMAND.cast
        ? { ...parsed, rain: this.sky.rainForCast((type, sky) => this.broadcast(type, sky)) }
        : parsed
    const brejo = this.area === MAP_ID.brejo
    const state = {
      doc,
      ground: (brejo ? this.deps.maps.brejoGround : this.deps.maps.riverGround).clone(),
      spot: brejo ? BREJO_SPOT : RIVER_SPOT,
    }
    const { outcome, applied } = executeFarmCommand(state, command, this.deps.now(), message.seq, this.deps.random)
    if (outcome.refusal) return this.refuse(client, doc, message.seq, outcome.refusal)
    this.deps.store.markPlayerDirty(doc.id)
    client.send(FARM_MSG.applied, applied satisfies AppliedCommand)
    if (command.type === FARM_COMMAND.cast) this.lines.cast(client, outcome.cast!, command, doc.tools)
    else if (command.type === FARM_COMMAND.reel) this.lines.ended(client, outcome.catch!)
    else if (command.type === FARM_COMMAND.comerFornada) this.showDeed(client, mealDeed(farmer, command.product))
  }

  /** A refusal carries the player's whole doc, to start again from. */
  private refuse(client: SeatClient, doc: PlayerDoc, seq: number, refusal: string): void {
    client.send(FARM_MSG.refused, { seq, refusal, doc, serverTime: this.deps.now() } satisfies RefusedMessage)
  }

  private onTravel(client: SeatClient, message: unknown): void {
    const farmer = this.state.farmers.get(client.sessionId)
    if (!this.canAct(client)) return
    const reply = answerTravel(this.deps.store, this.deps.maps, this.map, client.userData, farmer, message, {
      now: this.deps.now(),
    })
    this.answerDoor(client, reply)
  }

  private onTime(client: SeatClient, message: unknown): void {
    if (!isRecord(message) || typeof message.clientTime !== 'number') return
    client.send(FARM_MSG.time, { clientTime: message.clientTime, serverTime: this.deps.now() } satisfies TimeReply)
  }
}

/** Binds the room to the server's store, maps and clock (Colyseus builds rooms with no arguments). */
export function riverRoomWith(deps: RiverRoomDeps, area: RiverArea = MAP_ID.river): new () => RiverRoom {
  return class BoundRiverRoom extends RiverRoom {
    protected readonly deps = deps
    protected readonly area = area
  }
}

function isSeq(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value > 0
}
