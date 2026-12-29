import {
  canHorseEnter,
  doorCentre,
  GROUND_TERRAIN,
  HORSE_REFUSAL,
  horseSheet,
  vec2,
  whistleBlock,
  type GameMap,
  type Ground,
  type HorseGround,
  type HorseRefusal,
  type HorseView,
  type MapDoor,
  type MapId,
  type UsePlace,
  type Vec2,
} from '@ff2/shared'
import type { Room } from '@colyseus/sdk'
import type Phaser from 'phaser'
import {
  BUBBLES_OVER_HEAD_PX,
  BUBBLES_OVER_NAME_PX,
  HORSE_LOOK,
  HORSE_NAME,
  HORSE_NAME_NEAR_TILES,
  HORSE_TAP,
  HORSE_TARGET,
  RIDDEN_TAP,
  RUN_UP,
} from '../constants/horses'
import { ACTION, KEYBOARD_REACH_TILES } from '../constants/interaction'
import { NAME_TIMES } from '../constants/nameTags'
import type { ChoreRide } from '../chores/FarmerChores'
import type { Player } from '../entities/Player'
import type { ChosenAction, Interactable } from '../interaction/Interactable'
import type { Interactions, LooseThings } from '../interaction/Interactions'
import type { NamedFigure } from '../names/PlayerNames'
import type { RemoteFarmers } from '../net/RemoteFarmers'
import type { PlayerStore } from '../state/PlayerStore'
import type { WorldWalker } from '../world/WorldWalker'
import type { GameAudio } from '../audio/GameAudio'
import { SOUND } from '../constants/audio'
import type { BagWhistle } from '../farm/bagViews'
import type { BagPanel } from '../ui/BagPanel'
import { FarmerRide } from './FarmerRide'
import { HorseSounds } from './HorseSounds'
import { WaitingHorses } from './WaitingHorses'
import type { WaitingHorse } from './WaitingHorse'
import { Whistle } from './Whistle'

export interface SceneHorsesParts {
  room: Room
  store: PlayerStore
  player: Player
  others: RemoteFarmers | undefined
  walker: WorldWalker
  interactions: Interactions
  /** The terrain, for the horses to graze on its grass. */
  terrain: Ground
  /** The ground a horse may wait on, as the room knows it. */
  ground: () => HorseGround
  report: () => void
  audio: GameAudio
  bag: BagPanel
  /** The map, for the ways a called horse comes in by; `area`: which it is. */
  map: GameMap
  area: MapId
  /** A friend's farm, where the player's own horse does not come. */
  isVisit?: boolean
  /** The stable's door (tiles), on the map that has it. */
  stable?: Vec2
  /** Getting on or off calls off what the farmer was told before. */
  dropWork?: () => void
  /** False while the player is in a building. */
  isOutdoors?: () => boolean
}

/** The whistle of a map's Bolsa, which is made before the map's horses are. */
export const whistleOf = (horses: () => SceneHorses | undefined): BagWhistle => ({
  block: () => {
    const here = horses()
    return here ? here.block() : HORSE_REFUSAL.noHorsesHere
  },
  blow: () => horses()?.blow(),
})

/** A map's horses (#888): those that wait, the player's own ride and what taps do to them. Every map one may enter makes one. */
export class SceneHorses implements LooseThings, ChoreRide {
  private readonly waiting: WaitingHorses
  private readonly ride: FarmerRide
  private readonly sounds: HorseSounds
  private readonly blower: Whistle
  /** The last horse tapped, and until when its name shows wherever the player is. */
  private tapped: { owner: string; until: number } | undefined

  constructor(
    scene: Phaser.Scene,
    private readonly parts: SceneHorsesParts,
  ) {
    const { room, player, others, terrain, interactions, audio, map } = parts
    const denied = () => audio.play(SOUND.denied)
    this.sounds = new HorseSounds(scene, { audio, terrain, ear: () => player.position })
    this.blower = new Whistle(scene, parts)
    this.waiting = new WaitingHorses({
      scene,
      shown: () => (room.state as { horses?: Map<string, HorseView> }).horses,
      standOn: (at) => player.standOn(at),
      isGrass: ({ x, y }) => terrain.terrainOf(Math.floor(x), Math.floor(y)) === GROUND_TERRAIN.grass,
      isOutdoors: parts.isOutdoors ?? (() => true),
      tappable: (figure) => figure.takeTaps(HORSE_TAP),
      grid: () => parts.ground().grid,
      gates: map.doors.filter(({ targetMap }) => canHorseEnter(targetMap)).map((door) => doorCentre(door)),
      stable: parts.stable,
      isInView: (at) => {
        const { x, y } = player.standOn(at)
        const { left, right, top, bottom } = scene.cameras.main.worldView
        const { beyondView: out } = RUN_UP
        return x > left - out && x < right + out && y > top - out && y < bottom + out
      },
      now: () => parts.store.now(),
      hoof: (at) => this.sounds.hoof(at, false),
      neigh: (at) => this.sounds.neigh(at),
    })
    if (others) {
      others.horses = this.waiting
      others.moreNames = (names) => this.appendNames(names)
    }
    this.ride = new FarmerRide({ ...parts, denied, rider: this.rider, horses: this.waiting })
    interactions.loose = this
  }

  /** The player's id. */
  private get rider(): string {
    return this.parts.store.doc.id
  }

  /** Once a frame, after the farmer and the others moved. */
  update(deltaMs: number): void {
    this.waiting.update(deltaMs)
    this.ride.update()
    const { player } = this.parts
    player.horse?.takeTaps(player.isMounting ? HORSE_TAP : RIDDEN_TAP)
    if (player.riding && player.stepLanded) this.sounds.hoof(player.position, true)
  }

  // --- The whistle, in the Bolsa (`farm/bagViews` `BagWhistle`) ----------------------------------------------------------

  /** Why it brings no horse now. */
  block(): HorseRefusal | null {
    const { store, area, isVisit, isOutdoors } = this.parts
    return isOutdoors?.() === false ? HORSE_REFUSAL.noHorsesHere : whistleBlock(store.doc, area, isVisit)
  }

  blow(): void {
    this.blower.blow()
  }

  /** The farmer leaps now: where they are is not told to the room. */
  get movesFarmer(): boolean {
    return this.ride.movesFarmer
  }

  /** What a chosen bubble does to a horse; false when it is about something else. */
  choose({ target, action }: ChosenAction): boolean {
    this.ride.forgetNext()
    if (target !== HORSE_TARGET || action === ACTION.walk) return false
    this.parts.dropWork?.()
    if (action === ACTION.mount) this.ride.goToMount()
    else this.ride.getOff()
    return true
  }

  /** Runs what is done on foot at a place (tiles), off the horse first and with it out of the way. */
  onFoot(place: Vec2 | UsePlace, run: () => void): void {
    this.ride.onFoot(place, run)
  }

  /** Runs what needs them out of the saddle, where they are; the horse waits there. */
  offSaddle(run: () => void): void {
    if (this.parts.player.riding) this.ride.getOff(run)
    else run()
  }

  // --- Going to what waits in the queue (`chores/FarmerChores` `ride`) -----------------------------------------------------

  get isRiding(): boolean {
    return this.parts.player.horse !== undefined
  }

  get isComing(): boolean {
    const { player } = this.parts
    return player.isMounting || player.isWalkingPath
  }

  goTo(place: Vec2 | UsePlace, viewFollows: boolean): void {
    this.ride.onFoot(place, () => {}, viewFollows)
  }

  /** Goes through a door: on foot where no horse goes in, which then waits outside. `isVisit`: a friend's farm. */
  passDoor(door: MapDoor, go: () => void, isVisit = false): void {
    if (canHorseEnter(door.targetMap, isVisit)) go()
    else this.onFoot(doorCentre(door), go)
  }

  // --- Taps -------------------------------------------------------------------------------------------------------------

  under(gameObject: Phaser.GameObjects.GameObject, tile: Vec2): Interactable | undefined {
    const { player } = this.parts
    if (player.horse?.body === gameObject) return player.riding && this.riddenTarget()
    for (const [owner, horse] of this.waiting.all) {
      if (horse.figure.body !== gameObject) continue
      this.tapped = { owner, until: performance.now() + NAME_TIMES.tappedShows }
      return this.waitingTarget(owner, horse, tile)
    }
    return undefined
  }

  nearest(position: Vec2): { target: Interactable; tiles: number } | undefined {
    const { rider } = this
    const { player } = this.parts
    if (player.riding) return { target: this.riddenTarget(), tiles: KEYBOARD_REACH_TILES }
    const own = this.waiting.all.get(rider)
    if (!own) return undefined
    const tiles = Math.hypot(own.at.x - position.x, own.at.y - position.y)
    return tiles <= KEYBOARD_REACH_TILES ? { target: this.waitingTarget(rider, own, position), tiles } : undefined
  }

  private riddenTarget(): Interactable {
    const { player } = this.parts
    return {
      target: HORSE_TARGET,
      anchor: vec2(player.sprite.x, player.sprite.y - player.headAboveFoot + BUBBLES_OVER_HEAD_PX),
      tile: { ...player.position },
      actions: [ACTION.dismount],
      outline: { images: [player.horse!.body, player.sprite] },
    }
  }

  private waitingTarget(owner: string, { figure }: WaitingHorse, tile: Vec2): Interactable {
    const isOwn = owner === this.rider
    return {
      target: HORSE_TARGET,
      anchor: vec2(figure.body.x, figure.body.y - HORSE_LOOK[figure.horse].head + BUBBLES_OVER_NAME_PX),
      tile: vec2(tile.x, tile.y),
      actions: isOwn ? [ACTION.walk, ACTION.mount] : [ACTION.walk],
      outline: { images: [figure.body] },
    }
  }

  // --- Names ------------------------------------------------------------------------------------------------------------

  /** Everybody can tell whose horse it is (Lucas 2026-12-29): its name and its owner's, as one comes near or taps it. */
  private appendNames(names: NamedFigure[]): void {
    const { rider } = this
    const { player } = this.parts
    if (this.parts.isOutdoors?.() === false) return
    const now = performance.now()
    for (const [owner, { figure, at, isWalking }] of this.waiting.all) {
      const { x, y, visible } = figure.body
      const isNear = Math.hypot(at.x - player.position.x, at.y - player.position.y) <= HORSE_NAME_NEAR_TILES
      const isTapped = this.tapped?.owner === owner && now < this.tapped.until
      const { name } = horseSheet(figure.horse)
      names.push({
        // Another horse of the same owner's is another figure, with a name of its own.
        id: `${HORSE_TARGET}:${owner}:${figure.horse}`,
        name: owner === rider ? name : HORSE_NAME(name, this.waiting.ownerName(owner)),
        x,
        y,
        head: HORSE_LOOK[figure.horse].head,
        moving: isWalking,
        named: 'around',
        silent: !visible || !(isNear || isTapped),
      })
    }
  }
}
