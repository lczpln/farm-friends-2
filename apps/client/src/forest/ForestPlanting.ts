import {
  countOf,
  FARM_MSG,
  FARM_REFUSAL,
  FOREST_MSG,
  tileToWorld,
  TREE_PLANT_ENERGY,
  isTreeSeedId,
  vec2,
  worldToTile,
  type CollisionGrid,
  type FarmRefusal,
  type ForestResult,
  type Vec2,
  type Cell,
  type TreeSeedId,
} from '@ff2/shared'
import type { Room } from '@colyseus/sdk'
import Phaser from 'phaser'
import type { GameAudio } from '../audio/GameAudio'
import type { FarmerChores } from '../chores/FarmerChores'
import type { WorkedGround } from '../chores/SceneChores'
import { SOUND } from '../constants/audio'
import { DEPTH } from '../constants/depth'
import { WORK_LOOK } from '../constants/effects'
import { FOREST_PLACE_OUTLINE } from '../constants/farm'
import { TAP_MAX_TRAVEL_ART_PX } from '../constants/input'
import { ACTION, ACTION_ICONS } from '../constants/interaction'
import { FOREST_PLACES_SEEN, FOREST_SEED_SEEN_MS, FOREST_TEXT, TREE_ROOM_REFUSED_MARK } from '../constants/wilds'
import type { Player } from '../entities/Player'
import { isSpent } from '../farm/heldSpent'
import { TreeSeedRefusal } from '../farm/TreeSeedRefusal'
import { WaterOutlines } from '../farm/WaterOutlines'
import type { WorkEffects } from '../farm/WorkEffects'
import { SoilPainter } from '../interaction/SoilPainter'
import { onRoomMessage } from '../net/onRoomMessage'
import type { GameFeedback } from '../state/GameFeedback'
import type { PlayerStore } from '../state/PlayerStore'
import { ToolChip } from '../ui/hud/ToolChip'
import type { Toast } from '../ui/kit/Toast'
import { WorkQueue, type WorkJob } from '../work/WorkQueue'
import type { OcclusionFade } from '../world/OcclusionFade'
import type { WorldWalker } from '../world/WorldWalker'

interface ForestPlantingParts {
  scene: Phaser.Scene
  room: Room
  store: PlayerStore
  player: Player
  walker: WorldWalker
  collision: CollisionGrid
  effects: WorkEffects
  audio: GameAudio
  toast: Toast
  feedback: GameFeedback
  /** The cells a seed can go in now. */
  freeCells: () => readonly Cell[]
  /** Why a seed cannot go in the cell, with the seeds marked before it in the ground, or null. */
  refusalOf: (cell: Cell, sown: readonly Cell[]) => FarmRefusal | null
  /** What the farmer was told to do: the places marked for seeds wait their turn in it. */
  chores: () => FarmerChores
  /** Asks the server to plant there; the request's number, or undefined when it could not be sent. */
  send: (cell: Cell, seedId: TreeSeedId) => number | undefined
  /** The crowns over the ground's pictures, which open for a seed. */
  occlusion: OcclusionFade
  /** The server said no. */
  refused: (refusal: string) => void
}

/**
 * Planting tree seeds on the Morro as on the farm (#150): the seed comes out of the Bolsa into the hand, taps and drags
 * mark cells and the farmer plants them in that order. The forest is dense, so the few cells with room for a tree are
 * outlined while the seed is in hand.
 */
export class ForestPlanting implements WorkedGround {
  /** The places marked for seeds. */
  readonly plots: WorkQueue
  private readonly painter: SoilPainter
  private readonly chip: ToolChip
  private readonly outlines: WaterOutlines
  private readonly refusal: TreeSeedRefusal
  /** Seeds sent to the server and not answered yet: the Bolsa still counts them. */
  private readonly unanswered = new Map<number, TreeSeedId>()
  private seedsShown = 0
  /** The numbers say once per drag that nothing more fits in the queue. */
  private dragFullShown = false
  private readonly scratch = vec2()

  constructor(private readonly parts: ForestPlantingParts) {
    const { scene, room, player, collision } = parts
    this.plots = new WorkQueue(scene, player, collision, (job) => this.perform(job), DEPTH.forestMarks)
    this.painter = new SoilPainter(
      (cell, _action, seedId, fromDrag) => isTreeSeedId(seedId) && this.mark(cell, seedId, fromDrag),
      // Where there is no room the tap says why, rather than putting the seed away (as on the farm).
      () => true,
    )
    this.chip = new ToolChip(scene, () => this.putAway())
    this.outlines = new WaterOutlines(scene, FOREST_PLACE_OUTLINE)
    this.refusal = new TreeSeedRefusal(scene, parts.toast, parts.audio, DEPTH.forestMarks)
    onRoomMessage(room, FARM_MSG.doc, () => this.unanswered.clear())
    onRoomMessage<ForestResult>(room, FOREST_MSG.result, ({ seq, refusal }) => {
      if (this.unanswered.delete(seq) && refusal) parts.refused(refusal)
    })
    const onMove = (pointer: Phaser.Input.Pointer) => this.onPointerMove(pointer)
    const onUp = () => {
      this.painter.release()
      this.dragFullShown = false
    }
    scene.input.on(Phaser.Input.Events.POINTER_MOVE, onMove)
    scene.input.on(Phaser.Input.Events.POINTER_UP, onUp)
  }

  get isHolding(): boolean {
    return this.painter.isHolding
  }

  markedEnergy(): number {
    return (this.plots.pending.length + this.unanswered.size) * TREE_PLANT_ENERGY
  }

  isPainting(): boolean {
    return this.isHolding && this.parts.scene.input.activePointer.isDown
  }

  /** The chip's top edge while a seed is in hand. */
  get chipTop(): number {
    return this.chip.top ?? Infinity
  }

  /** The check that puts the seed away, while it is in hand (scripted checks). */
  get doneButtonCentre(): { x: number; y: number } | undefined {
    return this.chip.doneButtonCentre()
  }

  owns(object: Phaser.GameObjects.GameObject): boolean {
    return this.chip.owns(object)
  }

  /** The seed comes out of the Bolsa; false (and says so) when the hill has no room for a tree. */
  hold(seedId: TreeSeedId): boolean {
    const { audio, toast, walker } = this.parts
    const nearest = this.nearestFreeCell()
    if (!nearest) {
      audio.play(SOUND.denied)
      toast.show(FOREST_TEXT.full, ACTION_ICONS[ACTION.plantTree])
      return false
    }
    walker.stopFollowing()
    this.painter.hold(ACTION.plantTree, seedId)
    audio.play(SOUND.toolTaken)
    this.showChip(seedId)
    this.showFreeCells()
    this.bringIntoView(nearest)
    return true
  }

  /** A tap with the seed in hand marks the place; false when there is no seed in hand. */
  tap(tile: Vec2): boolean {
    return this.painter.tap(cellOf(tile)) !== 'none'
  }

  /** Marks one place to plant, with no seed held in the hand (the bubble's Plantar). */
  plantAt(cell: Cell, seedId: TreeSeedId): void {
    this.mark(cell, seedId)
  }

  /** The seed goes back in the Bolsa; the places already marked are still planted. */
  putAway(): void {
    this.painter.done()
    this.outlines.hide()
    const tool = this.chip.putAway()
    if (tool) this.parts.feedback.emit('toolStowed', { iconId: tool.iconId, screenX: tool.x, screenY: tool.y })
  }

  /** The room's trees changed. */
  groundChanged(): void {
    if (this.isHolding) this.showFreeCells()
  }

  update(deltaMs: number): void {
    this.plots.update(deltaMs)
    this.outlines.keepOff(this.parts.player.sprite)
    const { seedId } = this.painter
    if (!this.isHolding || !isTreeSeedId(seedId)) return
    if (this.seedsLeft(seedId) !== this.seedsShown) this.showChip(seedId)
    const waiting = this.plots.isBusy || this.unanswered.size > 0 || this.isPainting()
    if (!waiting && isSpent({ action: ACTION.plantTree, seedId }, this.parts.store.doc)) this.putAway()
  }

  private seedsLeft(seedId: TreeSeedId): number {
    return countOf(this.parts.store.doc.inventory, seedId)
  }

  /** The seeds of a kind on their way into the ground: still to be planted, or planted and not answered yet. */
  private seedsMarked(seedId: TreeSeedId): number {
    const sent = [...this.unanswered.values()]
    return [...this.plots.pending.map((job) => job.seedId), ...sent].filter((id) => id === seedId).length
  }

  private showChip(seedId: TreeSeedId): void {
    this.seedsShown = this.seedsLeft(seedId)
    this.chip.show({ iconId: seedId, count: this.seedsShown })
  }

  private showFreeCells(): void {
    this.outlines.show(this.parts.freeCells())
  }

  private nearestFreeCell(): Cell | undefined {
    const { x, y } = this.parts.player.position
    const away = (cell: Cell) => Math.hypot(cell.u + CELL_MIDDLE - x, cell.v + CELL_MIDDLE - y)
    let nearest: Cell | undefined
    for (const cell of this.parts.freeCells()) if (!nearest || away(cell) < away(nearest)) nearest = cell
    return nearest
  }

  /** The hill is wider than the screen: with no free cell well in view, the view glides to the nearest one. */
  private bringIntoView(nearest: Cell): void {
    const { scene, walker, freeCells } = this.parts
    const { worldView } = scene.cameras.main
    const middle = ({ u, v }: Cell) => tileToWorld(u + CELL_MIDDLE, v + CELL_MIDDLE, this.scratch)
    const reach = FOREST_PLACES_SEEN.viewShare / 2
    const isInView = (cell: Cell) => {
      const { x, y } = middle(cell)
      return (
        Math.abs(x - worldView.centerX) <= worldView.width * reach &&
        Math.abs(y - worldView.centerY) <= worldView.height * reach
      )
    }
    if (freeCells().some(isInView)) return
    const { x, y } = middle(nearest)
    walker.lookAt(x, y)
  }

  /** Marks a place for a seed, by the rules the server checks again when the seed lands. */
  private mark(cell: Cell, seedId: TreeSeedId, fromDrag = false): boolean {
    const { plots } = this
    if (plots.pending.some((job) => isSame(job, cell))) return false
    const noRoom = this.parts.refusalOf(cell, plots.pending)
    if (noRoom) {
      // A drag crosses mostly ground with no place for a seed.
      if (fromDrag) return false
      plots.refuse(cell, TREE_ROOM_REFUSED_MARK)
      this.refusal.show(noRoom, cell)
      return false
    }
    if (this.seedsMarked(seedId) >= this.seedsLeft(seedId)) {
      plots.refuse(cell)
      if (!fromDrag) this.parts.refused(FARM_REFUSAL.noSeed)
      return false
    }
    const chores = this.parts.chores()
    if (!chores.canPay(TREE_PLANT_ENERGY)) {
      plots.refuse(cell)
      this.parts.feedback.emit('noEnergy', {})
      return false
    }
    if (!chores.takesPlot(ACTION.plantTree)) {
      plots.refuse(cell)
      if (!this.dragFullShown) chores.sayFull()
      this.dragFullShown = fromDrag
      return false
    }
    this.refusal.clear()
    return chores.addPlot({ u: cell.u, v: cell.v, action: ACTION.plantTree, seedId, fromDrag })
  }

  /** The seed leaves the hand: the server is asked, and what the hill shows waits for its answer. */
  private perform(job: WorkJob): boolean {
    if (!isTreeSeedId(job.seedId)) return false
    const seq = this.parts.send({ u: job.u, v: job.v }, job.seedId)
    if (seq === undefined) return false
    this.unanswered.set(seq, job.seedId)
    const { effects, player, occlusion } = this.parts
    const { x, y } = tileToWorld(job.u + CELL_MIDDLE, job.v + CELL_MIDDLE, this.scratch)
    occlusion.reveal(x, y, FOREST_SEED_SEEN_MS)
    const { arc, effect } = WORK_LOOK[ACTION.plantTree]!
    effects.throwOnto(arc!, effect, player.pointOf(arc!.from), player.sprite.depth, job.u, job.v)
    return true
  }

  /** One finger (or the mouse) down and travelling with the seed in hand marks the places it crosses. */
  private onPointerMove(pointer: Phaser.Input.Pointer): void {
    const { scene } = this.parts
    if (!pointer.isDown || !this.isHolding || isSecondFingerDown(scene)) return
    if (Math.hypot(pointer.x - pointer.downX, pointer.y - pointer.downY) <= TAP_MAX_TRAVEL_ART_PX) return
    const world = pointer.positionToCamera(scene.cameras.main) as Phaser.Math.Vector2
    this.painter.dragOver(cellOf(worldToTile(world.x, world.y, this.scratch)))
  }
}

/** From a cell's corner to its middle, in tiles. */
const CELL_MIDDLE = 0.5
const isSame = (a: Cell, b: Cell) => a.u === b.u && a.v === b.v
const cellOf = ({ x, y }: Vec2): Cell => ({ u: Math.floor(x), v: Math.floor(y) })

/** Two fingers move the view, they never plant. */
function isSecondFingerDown({ input }: Phaser.Scene): boolean {
  return input.pointer1.isDown && input.pointer2.isDown
}
