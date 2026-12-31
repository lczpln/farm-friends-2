import {
  BREJO_GATHER_ENERGY,
  BREJO_MSG,
  brejoFindQty,
  checkBrejoGather,
  FARM_REFUSAL,
  facingTowards,
  vec2,
  worldToTile,
  type BrejoGathered,
  type CollisionGrid,
  type Vec2,
} from '@ff2/shared'
import type { Room } from '@colyseus/sdk'
import type Phaser from 'phaser'
import type { GameAudio } from '../../audio/GameAudio'
import type { ChoreClearing, ClearingQuote, ClearingRefusal } from '../../chores/FarmerChores'
import type { ChoreThings } from '../../chores/ChoreTaps'
import { refuseThing } from '../../chores/refuseThing'
import { SOUND } from '../../constants/audio'
import { ACTION } from '../../constants/interaction'
import type { WildAction } from '../../constants/wilds'
import type { Player } from '../../entities/Player'
import type { createRiverFeedback } from '../../farm/riverFeedback'
import { WildWork, type BlowResult, type WildJob } from '../../farm/WildWork'
import { XpTally } from '../../farm/XpTally'
import type { Interactable } from '../../interaction/Interactable'
import { nearbyPixel } from '../../interaction/Interactions'
import { onRoomMessage } from '../../net/onRoomMessage'
import type { PositionReporter } from '../../net/PositionReporter'
import { sendIfOpen } from '../../net/sendIfOpen'
import type { PlayerStore } from '../../state/PlayerStore'
import { pieceCoversPoint } from '../pieceOpacity'
import type { Gatherable } from './Habitat'
import { deckRise } from './land'

/** How near a find the keyboard picks it out (tiles). */
const KEYBOARD_REACH_TILES = 1.3
/** Where a find's bubbles open: beside it, on the side away from the farmer, this far up its picture. */
const BUBBLES = { asidePx: 34, heightShare: 0.64 } as const

export interface MarshFindsParts extends ReturnType<typeof createRiverFeedback> {
  scene: Phaser.Scene
  nodes: readonly Gatherable[]
  store: PlayerStore
  room: Room
  audio: GameAudio
  player: Player
  reporter: PositionReporter
  /** The boards above the water now. */
  collision: () => CollisionGrid
}

/**
 * What one picks in the Brejo do Sapo, as the farmer's queue knows it (Lucas 2026-12-30: no map behaves its own way).
 * "Catar" goes through the farm's own `WildWork`; only where he stands for each find and who is asked differ. A find's
 * piece id is its place in BREJO_NODES.
 */
export class MarshFinds implements ChoreClearing, ChoreThings {
  private readonly work: WildWork
  /** Asked for, with no answer yet: nobody picks it twice. */
  private readonly asked = new Set<number>()
  private isRaining = false

  constructor(private readonly parts: MarshFindsParts) {
    const { scene, player, room, collision, audio } = parts
    this.work = new WildWork(player, collision, (job) => this.land(job), {
      standsFor: ({ spot }) => this.standsFor(spot.id),
      gaveUp: () => audio.play(SOUND.denied),
    })
    onRoomMessage<BrejoGathered>(room, BREJO_MSG.gathered, (result) => this.gathered(result))
    // An answer lost with the connection never comes.
    const forget = () => this.asked.clear()
    room.onReconnect(forget)
    scene.events.once('shutdown', () => room.onReconnect.remove(forget))
  }

  get isBusy(): boolean {
    return this.work.isBusy
  }

  get isSwinging(): boolean {
    return this.work.isSwinging
  }

  /** What stands there to be picked; null once it is taken, under water, or waits for rain. */
  stageOf(id: number): string | null {
    return this.standing(id)?.itemId ?? null
  }

  order(id: number, action: WildAction): boolean {
    const find = this.standing(id)
    if (!find) return false
    const { x, y } = find.at
    const spot = { id, frame: find.itemId, position: find.at, u: Math.floor(x), v: Math.floor(y) }
    const setsOff = this.work.start({ spot, action, solid: false })
    if (!setsOff) this.parts.audio.play(SOUND.denied)
    return setsOff
  }

  stop(): void {
    this.work.clear()
  }

  quote(id: number): ClearingQuote {
    const { store } = this.parts
    return { refusal: checkBrejoGather(store.doc, id, store.now(), this.isRaining), energy: BREJO_GATHER_ENERGY }
  }

  refuse(id: number, refusal: ClearingRefusal): void {
    const find = this.parts.nodes[id]
    if (!find) return
    const toScreen = (world: Vec2) => this.parts.space.toScreen(world)
    refuseThing({ ...this.parts, toScreen }, { image: this.imageOf(id), foot: find.at }, refusal)
  }

  onPiece(id: number): Interactable | undefined {
    const find = this.standing(id)
    if (!find) return undefined
    const { image, at } = find
    const aside = image.x >= this.parts.player.sprite.x ? BUBBLES.asidePx : -BUBBLES.asidePx
    return {
      target: 'piece:' + image.frame.name,
      tile: at,
      pieceId: id,
      outline: { images: [image] },
      anchor: vec2(image.x + aside, image.y - image.height * BUBBLES.heightShare),
      actions: [ACTION.walk, ACTION.gather],
    }
  }

  imageOf(id: number): Phaser.GameObjects.Image | undefined {
    return this.standing(id)?.image
  }

  get images(): Phaser.GameObjects.Image[] {
    return this.parts.nodes.filter(({ image }) => image.visible).map(({ image }) => image)
  }

  /** The find drawn at a world point, or a near miss. */
  at(x: number, y: number): Interactable | undefined {
    return this.first(({ image }) => pieceCoversPoint(image, x, y) || Number.isFinite(nearbyPixel(image, x, y)))
  }

  /** The find beside the farmer, for the keyboard. */
  nearest(): Interactable | undefined {
    const { x, y } = this.parts.player.position
    return this.first(({ at }) => Math.hypot(x - at.x, y - at.y) < KEYBOARD_REACH_TILES)
  }

  /** Once a frame. `paused` while the map cannot be played. */
  update(deltaMs: number, isRaining: boolean, paused = false): void {
    this.isRaining = isRaining
    const going = this.work.current?.spot.id
    // The water took it, or the rain stopped, before he got there.
    if (going !== undefined && !this.standing(going)) this.work.clear()
    this.work.update(deltaMs, paused)
  }

  /** He leaves what he was at (a meal). */
  putDown(): void {
    this.work.update(0, true)
  }

  private first(isIt: (find: Gatherable) => boolean): Interactable | undefined {
    const id = this.parts.nodes.findIndex((find, i) => this.standing(i) !== undefined && isIt(find))
    return id < 0 ? undefined : this.onPiece(id)
  }

  private standing(id: number): Gatherable | undefined {
    const find = this.parts.nodes[id]
    return find && find.image.visible && !find.taken && !this.asked.has(id) ? find : undefined
  }

  /** Each find is picked from one board, looking at it over the water. */
  private standsFor(id: number) {
    const { at, image, y, land } = this.parts.nodes[id]!
    const target = worldToTile(image.x, y + (land ? deckRise : 0), vec2())
    return [{ at, facing: facingTowards(at, target, this.parts.player.facing) }]
  }

  /** His hands reach it: the room is asked from where he stands. */
  private land({ spot: { id } }: WildJob): BlowResult {
    const { reporter, player, room } = this.parts
    const { refusal } = this.quote(id)
    if (refusal) this.refuse(id, refusal)
    else {
      reporter.tell(player.position, player.facing)
      if (sendIfOpen(room, BREJO_MSG.gather, { id })) this.asked.add(id)
    }
    return 'done'
  }

  private gathered({ id, refusal, xpGain }: BrejoGathered): void {
    this.asked.delete(id)
    const { feedback, space, audio, nodes } = this.parts
    const find = nodes[id]
    if (!find) return
    if (refusal) {
      if (refusal === FARM_REFUSAL.noEnergy || refusal === FARM_REFUSAL.bagFull) this.refuse(id, refusal)
      else audio.play(SOUND.denied)
      return
    }
    audio.playInRow(SOUND.harvest)
    const at = space.toScreen(find.image)
    const origin = { screenX: at.x, screenY: at.y }
    const tally = new XpTally(feedback)
    tally.add(xpGain)
    tally.flush(at)
    feedback.emit('worked', { energy: BREJO_GATHER_ENERGY, ...origin })
    feedback.emit('harvested', { itemId: find.itemId, qty: brejoFindQty(find.itemId), ...origin })
  }
}
