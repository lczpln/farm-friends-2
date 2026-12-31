import {
  BARN_FILES,
  type BuiltCoop,
  COOP_FILES,
  type EnterReply,
  type ESTUFA_SIDES,
  type GameMap,
  loadTiledMap,
  parseRepairsView,
  REPAIR_ID,
  repairWorkingOn,
  type TiledMap,
} from '@ff2/shared'
import { farmMapKey } from '../../constants/assets'
import { BARN_SOUNDS } from '../../constants/barn'
import { BarnRoom } from '../BarnRoom'
import { CoopRoom } from '../CoopRoom'
import { EstufaRoom } from '../EstufaRoom'
import { HeldViews } from '../HeldViews'
import { type InteriorParts, ROOM_DEPTH } from './InteriorParts'

/** The size a building is drawn at when nothing says its own. */
const FALLBACK_SIZE: BuiltCoop = 4
const FALLBACK_GREENHOUSE_SIDE = 3

export type GreenhouseSide = (typeof ESTUFA_SIDES)[number]

/** Makes the rooms of the animals and of the greenhouse: the owner's from their doc, a friend's from the room's state. */
export class RoomMaker {
  /** A friend's animals, as they were until the owner's hand gets there. */
  private readonly hensShown = new HeldViews<number, { fed: boolean; egg: number }>((i) => this.holds(i))
  private readonly animalsShown = new HeldViews<number, { kind: string; fed: boolean; milk: number }>((i) =>
    this.holds(i),
  )

  constructor(private readonly parts: InteriorParts) {}

  private holds(place: number): boolean {
    return this.parts.deeds?.holds(place) ?? false
  }

  private mapOf(file: string): GameMap {
    return loadTiledMap(this.parts.scene.cache.tilemap.get(farmMapKey(file)).data as TiledMap)
  }

  greenhouse(side: GreenhouseSide | undefined): EstufaRoom {
    const { scene, session, room, effects, deeds } = this.parts
    const { store, canWork } = session
    const workingOn = () =>
      canWork ? repairWorkingOn(store.doc, store.now()) : parseRepairsView(room.state.repairs).working
    return new EstufaRoom(
      scene,
      side ?? FALLBACK_GREENHOUSE_SIDE,
      ROOM_DEPTH,
      session.ground.tileset,
      () => (canWork ? store.doc.estufa : undefined),
      canWork ? undefined : room.state.estufaPlots,
      () => store.now(),
      effects,
      () => workingOn() === REPAIR_ID.estufa,
      (cell) => deeds?.holdsCell(cell) ?? false,
    )
  }

  barn(builtSize: BuiltCoop | undefined, arrivals: EnterReply['arrivals']): BarnRoom {
    const { scene, session, room, audio } = this.parts
    const { store, canWork } = session
    audio.load(BARN_SOUNDS)
    const size = builtSize || store.doc.barn.size || FALLBACK_SIZE
    const animalIn = (index: number) => {
      if (!canWork) {
        const seen = room.state.barnAnimals.find((a: { stall: number }) => a.stall === index)
        return this.animalsShown.latest(index, seen && { kind: seen.kind, fed: seen.fed, milk: seen.milk })
      }
      const animal = store.doc.barn.animals.find((a) => a.stall === index)
      return animal ? { kind: animal.kind, fed: !!animal.slot, milk: animal.milk ?? -1 } : undefined
    }
    const play = (id: string) => audio.play(id)
    return new BarnRoom(scene, this.mapOf(BARN_FILES[size]), size, ROOM_DEPTH, animalIn, play, arrivals)
  }

  coop(builtSize: BuiltCoop | undefined): CoopRoom {
    const { scene, session, room, audio } = this.parts
    const { store, canWork } = session
    const size = builtSize || store.doc.coop.size || FALLBACK_SIZE
    const henIn = (index: number) => {
      if (!canWork) {
        const seen = room.state.hens.at(index)
        return this.hensShown.latest(index, seen && { fed: seen.fed, egg: seen.egg })
      }
      const hen = store.doc.coop.hens[index]
      return hen ? { fed: !!hen.slot, egg: hen.nest ?? -1 } : undefined
    }
    return new CoopRoom(scene, this.mapOf(COOP_FILES[size]), size, ROOM_DEPTH, henIn, (id) => audio.play(id))
  }
}
