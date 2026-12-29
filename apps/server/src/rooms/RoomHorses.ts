import type { MapSchema } from '@colyseus/schema'
import {
  dismountHorse,
  FACINGS,
  getOff,
  HORSE_REFUSAL,
  HORSES_SHOWN_MAX,
  isFacing,
  mountHorse,
  nearestHorseSpot,
  PIECE_REACH_TILES,
  POSITION_SLACK_TILES,
  riddenHorse,
  waitingPlace,
  type HorseGround,
  type HorsePlace,
  type HorseRefusal,
  type Location,
  type PlayerDoc,
  type PlayerId,
  type Vec2,
} from '@ff2/shared'
import type { GameStore } from '../store/GameStore'
import type { FarmerState } from './FarmRoomState'
import { HorseState } from './HorseState'
import { parkedHorsesOf, type ParkedHorses } from './parkedHorses'

export interface RoomHorsesDeps {
  store: GameStore
  /** The map's id, as a waiting horse's place says it. */
  map: string
  /** A farm: only its owner's horse waits there. */
  ownerId?: PlayerId
  farmers: MapSchema<FarmerState>
  /** The horses waiting, in the room's state, by their owner's id. */
  shown: MapSchema<HorseState>
  /** The ground outdoors, and the gardens horses keep off. */
  ground: () => HorseGround
  /** A point of this map as a doc keeps it. */
  keep: (at: Vec2) => Location
  /** Where a kept place is on this map now, on free ground. */
  find: (kept: Location) => Vec2
}

/**
 * The horses of one room (#888): who rides, the horses waiting for their owners, getting on and off. The truth is each
 * player's doc (`horses/horses.ts`); this keeps the room's state in step with it, in every copy of the map.
 */
export class RoomHorses {
  private readonly parked: ParkedHorses
  private readonly stopListening: () => void

  constructor(private readonly deps: RoomHorsesDeps) {
    this.parked = parkedHorsesOf(deps.store)
    this.stopListening = this.parked.listen((ownerId) => this.changed(ownerId))
    this.refresh()
  }

  close(): void {
    this.stopListening()
  }

  /** Somebody came onto the map: their own horse shows even where there are too many for all to. */
  arrived(ownerId: PlayerId): void {
    if (this.waitsHere(ownerId) && !this.deps.shown.has(ownerId)) this.refresh()
  }

  /** Gets on the horse that waits beside them: the farmer is where it stood from now on. */
  mount(farmer: FarmerState, doc: PlayerDoc): HorseRefusal | null {
    // From inside a building the horse outside is on another ground, whose points say nothing of how near it is.
    const horse = farmer.area === this.deps.map ? this.deps.shown.get(doc.id) : undefined
    if (!horse) return riddenHorse(doc) ? HORSE_REFUSAL.alreadyRiding : HORSE_REFUSAL.noHorse
    const reach = PIECE_REACH_TILES + POSITION_SLACK_TILES
    if (Math.hypot(farmer.x - horse.x, farmer.y - horse.y) > reach) return HORSE_REFUSAL.horseTooFar
    const { x, y, facing } = horse
    const refusal = mountHorse(doc)
    if (refusal) return refusal
    Object.assign(farmer, { x, y, facing, moving: false })
    this.parked.changed(doc.id)
    return null
  }

  /** Gets off where they are: beside the horse, or staying put while it walks off to where it can wait. */
  dismount(farmer: FarmerState, doc: PlayerDoc, towards?: Vec2): HorseRefusal | null {
    if (!riddenHorse(doc)) return HORSE_REFUSAL.notRiding
    const facing = facingOf(farmer)
    const { horse, farmer: feet } = getOff(this.groundFor(doc.id), farmer, facing, towards)
    dismountHorse(doc, this.placeAt(horse, farmer))
    Object.assign(farmer, feet, { moving: false })
    this.parked.changed(doc.id)
    return null
  }

  /** They go in where no horse may, or are gone already: it waits where they were. */
  leftBehind(farmer: FarmerState, doc: PlayerDoc): void {
    if (!riddenHorse(doc)) return
    dismountHorse(doc, this.placeAt(nearestHorseSpot(this.groundFor(doc.id), farmer), farmer))
    this.parked.changed(doc.id)
  }

  /** The ground may have changed: a horse where something stands now steps off, as farmers do. */
  refresh(): void {
    const { shown, store, map } = this.deps
    const waiting = [...this.parked.on(map)].filter((id) => this.waitsHere(id)).map((id) => store.getPlayer(id)!)
    const picked = waiting.length <= HORSES_SHOWN_MAX ? waiting : this.pick(waiting)
    const kept = new Set(picked.map(({ id }) => id))
    for (const id of [...shown.keys()]) if (!kept.has(id)) shown.delete(id)
    for (const doc of picked) this.show(doc)
  }

  /** On a map with too many: those of whoever is there, then of who played last. */
  private pick(waiting: PlayerDoc[]): PlayerDoc[] {
    const here = new Set([...this.deps.farmers.values()].map(({ playerId }) => playerId))
    const rank = ({ id, progress }: PlayerDoc) => (here.has(id) ? Infinity : (progress.seenAt ?? 0))
    return waiting.sort((a, b) => (rank(a) === rank(b) ? 0 : rank(b) - rank(a))).slice(0, HORSES_SHOWN_MAX)
  }

  private show(doc: PlayerDoc): void {
    const { shown, find, ground } = this.deps
    const place = waitingPlace(doc)!
    const { x, y } = nearestHorseSpot(ground(), find(place))
    const view = { horse: doc.horses.out!.horse, owner: place.owner, x, y, facing: place.facing }
    const current = shown.get(doc.id)
    // Assigning equal values sends nothing.
    if (current) Object.assign(current, view)
    else shown.set(doc.id, new HorseState(view))
  }

  private changed(ownerId: PlayerId): void {
    const { farmers, store, shown } = this.deps
    const doc = store.getPlayer(ownerId)
    if (!doc) return
    for (const farmer of farmers.values()) if (farmer.playerId === ownerId) farmer.riding = riddenHorse(doc) ?? ''
    if (shown.has(ownerId) || this.waitsHere(ownerId)) this.refresh()
  }

  private waitsHere(ownerId: PlayerId): boolean {
    const { map, ownerId: farmOwner } = this.deps
    return this.parked.on(map).has(ownerId) && (farmOwner === undefined || farmOwner === ownerId)
  }

  /** The ground as this player's horse finds it, with everybody else's already there. */
  private groundFor(ownerId: PlayerId): HorseGround {
    const others = [...this.deps.shown].filter(([id]) => id !== ownerId).map(([, horse]) => horse)
    return { ...this.deps.ground(), others }
  }

  private placeAt(at: Vec2, farmer: FarmerState): HorsePlace {
    return { ...this.deps.keep(at), facing: facingOf(farmer), owner: farmer.name }
  }
}

function facingOf({ facing }: FarmerState) {
  return isFacing(facing) ? facing : FACINGS[0]
}
