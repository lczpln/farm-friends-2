import {
  canHorseEnter,
  doorCentre,
  GROUND_TERRAIN,
  horseSheet,
  vec2,
  type Ground,
  type HorseGround,
  type HorseView,
  type MapDoor,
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
import { FarmerRide } from './FarmerRide'
import { WaitingHorses } from './WaitingHorses'
import type { WaitingHorse } from './WaitingHorse'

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
  denied: () => void
  /** Getting on or off calls off what the farmer was told before. */
  dropWork?: () => void
  /** False while the player is in a building. */
  isOutdoors?: () => boolean
}

/** A map's horses (#888): those that wait, the player's own ride and what taps do to them. Every map one may enter makes one. */
export class SceneHorses implements LooseThings, ChoreRide {
  private readonly waiting: WaitingHorses
  private readonly ride: FarmerRide
  /** The last horse tapped, and until when its name shows wherever the player is. */
  private tapped: { owner: string; until: number } | undefined

  constructor(
    scene: Phaser.Scene,
    private readonly parts: SceneHorsesParts,
  ) {
    const { room, player, others, terrain, interactions } = parts
    this.waiting = new WaitingHorses({
      scene,
      shown: () => (room.state as { horses?: Map<string, HorseView> }).horses,
      standOn: (at) => player.standOn(at),
      isGrass: ({ x, y }) => terrain.terrainOf(Math.floor(x), Math.floor(y)) === GROUND_TERRAIN.grass,
      isOutdoors: parts.isOutdoors ?? (() => true),
      tappable: (figure) => figure.takeTaps(HORSE_TAP),
    })
    if (others) {
      others.horses = this.waiting
      others.moreNames = (names) => this.appendNames(names)
    }
    this.ride = new FarmerRide({ ...parts, rider: this.rider, horses: this.waiting })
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
    this.parts.player.horse?.takeTaps(this.parts.player.isMounting ? HORSE_TAP : RIDDEN_TAP)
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
        id: `${HORSE_TARGET}:${owner}`,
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
