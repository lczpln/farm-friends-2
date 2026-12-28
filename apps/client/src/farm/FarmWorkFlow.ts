import { estufaOf } from './plotSpace'
import type Phaser from 'phaser'
import {
  cropOfSeed,
  energyAt,
  isEstufaPlot,
  FARM_COMMAND,
  FARM_REFUSAL,
  type CommandOutcome,
  type FarmCommand,
  type FarmRefusal,
  type AreaAxis,
  type GameMap,
  type WorkArea,
  WORK_AREA_SHAPES,
} from '@ff2/shared'
import { AREA_FEEL, AREA_TOOL_OF } from '../constants/workArea'
import { RECENT_SEEDS } from './RecentSeeds'
import type { ToolAreas } from './ToolAreas'
import type { GameAudio } from '../audio/GameAudio'
import type { FarmerChores } from '../chores/FarmerChores'
import { SOUND } from '../constants/audio'
import { WORK_LOOK, WORK_SOUND } from '../constants/effects'
import { GARDEN_GATE } from '../constants/gardenGate'
import { SHOP_TEXT } from '../constants/shop'
import {
  ACTION,
  ACTION_ICONS,
  BAG_FULL_SHAKE,
  WORK_MARK_NO_ENERGY,
  WORK_MARK_REFUSED,
  ZONE_KIND,
  type ActionId,
} from '../constants/interaction'
import { LOW_ENERGY } from '../constants/ui'
import { shakeFeel } from '../ui/kit/feel'
import { isTreeRoomRefusal, type TreeSeedRefusal } from './TreeSeedRefusal'
import { TREE_ROOM_REFUSED_MARK, WILD_TEXT } from '../constants/wilds'
import type { Player } from '../entities/Player'
import type { Interactions } from '../interaction/Interactions'
import type { Cell } from '../interaction/SoilPainter'
import type { GameFeedback } from '../state/GameFeedback'
import type { PlayerStore } from '../state/PlayerStore'
import type { Toast } from '../ui/kit/Toast'
import type { WorkJob, WorkQueue } from '../work/WorkQueue'
import type { CropLayer } from './CropLayer'
import type { FarmClearing } from './FarmClearing'
import type { FarmPlots, PlotOutcome } from './FarmPlots'
import type { ScreenSpace } from './ScreenSpace'
import type { WorkEffects } from './WorkEffects'

/** Refusals worth a "no" sound (the others only mean "nothing to do on this cell"). */
const REFUSALS_TO_SOUND: ReadonlySet<FarmRefusal> = new Set([
  FARM_REFUSAL.noSeed,
  FARM_REFUSAL.canEmpty,
  FARM_REFUSAL.wildInTheWay,
  FARM_REFUSAL.fruitOnTree,
])
const soundOf = (action: ActionId): string | undefined => (WORK_SOUND as Partial<Record<ActionId, string>>)[action]
/** A cell's middle, as a share of the cell. */
const CELL_CENTRE = 0.5

export interface FarmWorkParts {
  scene: Phaser.Scene
  /** Tilling outside the garden fence: the gate's sign shows when the fence grows (#139). */
  pulseGardenSign: (cell?: Cell) => void
  /** The owner's plots; a visitor has none and works nothing. */
  plots: FarmPlots | undefined
  work: WorkQueue
  /** What the farmer was told to do: marked plots wait their turn in it. */
  chores: FarmerChores
  crops: CropLayer
  clearing: FarmClearing
  interactions: Interactions
  effects: WorkEffects
  player: Player
  store: PlayerStore
  map: GameMap
  audio: GameAudio
  feedback: GameFeedback
  toast: Toast
  space: ScreenSpace
  /** The clear ground a refused tree seed needs (#150). */
  treeRefusal: TreeSeedRefusal
  /** The work area picked for the hoe and the can (#401). */
  areas: ToolAreas
}

/**
 * The plot work of the owner's farm: a marked cell is checked by the farm rules, done when the farmer reaches it
 * (rule, effect, sound, HUD feedback), and answered by the server (a harvest's stars and a new Nível are its call).
 */
export class FarmWorkFlow {
  private lowEnergyWarned = false
  /** One bar jolt, note and sound per zero-energy drag gesture (each refused cell still shakes its own mark). */
  private dragNoEnergyShown = false
  /** "Bolsa cheia" shows once per drag (#410). */
  private dragBagFullShown = false
  /** Planting-level refusal shows once per drag (#636). */
  private dragLockedShown = false
  /** The numbers say once per drag that nothing more fits in the queue. */
  private dragFullShown = false

  constructor(private readonly parts: FarmWorkParts) {}

  /** A new paint gesture begins: its first zero-energy refusal may speak again. */
  startGesture(): void {
    this.dragNoEnergyShown = false
    this.dragBagFullShown = false
    this.dragLockedShown = false
    this.dragFullShown = false
  }

  /** Energy of the marked cells not yet worked. */
  markedEnergy(): number {
    const { plots, work } = this.parts
    return plots ? work.pending.reduce((sum, job) => sum + plots.energyOfJob(job), 0) : 0
  }

  /**
   * Marks a cell for the farmer, where the action can be done there (in the field, by the farm rules). With a bigger
   * area picked for the hoe or the can (#401), its shape is laid around the cell along `axis`.
   */
  markCell(cell: Cell, action: ActionId, seedId?: string, fromDrag = false, axis: AreaAxis = 'u'): boolean {
    const { plots, work, chores } = this.parts
    if (!plots || !this.worksCell(cell, action)) return false
    const area = this.areaFor(action, axis)
    const job: WorkJob = { u: cell.u, v: cell.v, action, seedId, fromDrag, ...(area && { area }) }
    // The rocks and trees he was told before these plots take their share of his energy first.
    const outOfEnergy = () => (chores.canPay(plots.energyOfJob(job)) ? null : FARM_REFUSAL.noEnergy)
    const refusal = plots.check(job, work.pending) ?? outOfEnergy()
    if (refusal) {
      this.refused(refusal, cell, fromDrag, seedId)
      return false
    }
    if (!chores.takesPlot(action)) {
      work.refuse(cell)
      if (!this.dragFullShown) chores.sayFull()
      this.dragFullShown = fromDrag
      return false
    }
    if (action === ACTION.plantTree) this.parts.treeRefusal.clear()
    return chores.addPlot(job)
  }

  /** The area picked for the tool of this action, or none (one plot, or not an area tool). */
  areaFor(action: ActionId, axis: AreaAxis = 'u'): WorkArea | undefined {
    const tool = AREA_TOOL_OF[action]
    if (!tool) return undefined
    const shape = this.parts.areas.current(tool, this.parts.store.doc.tools.tiers[tool])
    return shape === 'one' ? undefined : { shape, axis }
  }

  /**
   * A cell the tool in hand can ever work: the plot tools in the field with nothing built on it; a tree seed anywhere
   * on the map (#150: where it has no room it says so, rather than going back in the Bolsa).
   */
  worksCell(cell: Cell, action: ActionId): boolean {
    const room = estufaOf(this.parts.scene)
    if (room && action === ACTION.plantTree) return false
    if (action !== ACTION.plantTree) return this.isFieldCell(cell)
    const { map } = this.parts
    return cell.u >= 0 && cell.v >= 0 && cell.u < map.widthTiles && cell.v < map.heightTiles
  }

  /** A cell the plot tools can ever work: in the field, with nothing built on it. */
  isFieldCell(cell: Cell): boolean {
    const room = estufaOf(this.parts.scene)
    if (room) return isEstufaPlot(room.side, cell.u, cell.v)
    const { interactions, map } = this.parts
    return (
      interactions.cellInZone(cell.u, cell.v, ZONE_KIND.plot) &&
      !map.collision.isBlockedAt(cell.u + CELL_CENTRE, cell.v + CELL_CENTRE)
    )
  }

  /** The farmer reached a marked cell: apply the farm rule, then sound and HUD. Returns false when refused. */
  perform(job: WorkJob): boolean {
    const { plots, crops, effects, player } = this.parts
    if (!plots) return false
    // A ripe crop about to be pulled jumps from where it stood (its cell's image goes with the rule).
    const room = estufaOf(this.parts.scene)
    if (job.action === ACTION.harvest && !plots.check(job, [])) (room ?? crops).popAt(job.u, job.v)
    const outcome = plots.perform(job)
    room?.sync()
    const look = WORK_LOOK[job.action]
    if (look && !outcome.refusal && outcome.worked) this.landArea(job, outcome.worked)
    else if (look && !outcome.refusal) {
      if (look.arc) {
        const from = player.pointOf(look.arc.from)
        effects.throwOnto(look.arc, look.effect, from, player.sprite.depth, job.u, job.v)
      } else effects.playAt(look.effect, job.u, job.v)
    }
    this.afterWork(outcome, job)
    return !outcome.refusal
  }

  /**
   * One big swing over an area (#401): the can's arc of drops onto the centre, then every plot bursts from the centre
   * out, its sound layered on the same stagger, and the view shakes by the area's size.
   */
  private landArea(job: WorkJob, worked: readonly Cell[]): void {
    const { effects, player, audio } = this.parts
    const look = WORK_LOOK[job.action]!
    const sound = soundOf(job.action)
    const burst = () => effects.playAcross(look.effect, worked, AREA_FEEL.staggerMs, () => sound && audio.play(sound))
    if (look.arc)
      effects.throwOnto(look.arc, look.effect, player.pointOf(look.arc.from), player.sprite.depth, job.u, job.v)
    burst()
    const size = job.area ? WORK_AREA_SHAPES.indexOf(job.area.shape) : 0
    effects.shake(AREA_FEEL.shakePx[size] ?? 0, AREA_FEEL.shakeMs)
  }

  /** A refusal worth a sound says no; a single hoe tap on already tilled soil also shakes its mark. */
  refused(refusal: FarmRefusal, cell?: Cell, fromDrag = false, seedId?: string): void {
    const { audio, work, feedback, toast } = this.parts
    if (refusal === FARM_REFUSAL.cannotTill) {
      if (fromDrag) return
      audio.play(SOUND.denied)
      if (cell) work.refuse(cell)
      return
    }
    if (refusal === FARM_REFUSAL.outsideGarden) {
      if (fromDrag) return
      audio.play(SOUND.denied)
      if (cell) work.refuse(cell, { ...WORK_MARK_REFUSED, tint: GARDEN_GATE.outsideMarkTint })
      this.parts.pulseGardenSign(cell)
      return
    }
    if (isTreeRoomRefusal(refusal)) {
      if (cell) work.refuse(cell, TREE_ROOM_REFUSED_MARK)
      if (!fromDrag) this.parts.treeRefusal.show(refusal, seedId, cell)
      return
    }
    if (refusal === FARM_REFUSAL.bagFull) {
      // The crop stays ripe on its plot (#410): its mark shakes, and the paper over it says why, once per drag.
      if (cell) work.refuse(cell)
      if (fromDrag && this.dragBagFullShown) return
      if (fromDrag) this.dragBagFullShown = true
      feedback.emit('bagFull', this.bagFullAt(cell))
      return
    }
    if (refusal === FARM_REFUSAL.noEnergy) {
      if (cell) work.refuse(cell, WORK_MARK_NO_ENERGY)
      if (fromDrag && this.dragNoEnergyShown) return
      if (fromDrag) this.dragNoEnergyShown = true
      feedback.emit('noEnergy', cell ? { cell } : {})
      return
    }
    if (refusal === FARM_REFUSAL.locked) {
      if (cell) work.refuse(cell)
      if (fromDrag && this.dragLockedShown) return
      if (fromDrag) this.dragLockedShown = true
      audio.play(SOUND.denied)
      const unlockLevel = seedId ? cropOfSeed(seedId)?.unlockLevel : undefined
      if (unlockLevel !== undefined) toast.show(SHOP_TEXT.plantLocked(unlockLevel), seedId)
      return
    }
    // Every seed left is already marked or planted: the mark's shake answers the tap.
    if (refusal === FARM_REFUSAL.noSeed && cell) work.refuse(cell)
    if (REFUSALS_TO_SOUND.has(refusal)) audio.play(SOUND.denied)
    if (refusal === FARM_REFUSAL.canEmpty) feedback.emit('canRefused', {})
    if (refusal === FARM_REFUSAL.fruitOnTree) toast.show(WILD_TEXT.pickFruitFirst, ACTION_ICONS.gather)
    if (refusal === FARM_REFUSAL.wildInTheWay) toast.show(WILD_TEXT.clearFirst, ACTION_ICONS.cut)
  }

  /** Where "Bolsa cheia" answers (#410): over the top of the crop, which shakes; else the cell, else the farmer. */
  private bagFullAt(cell?: Cell): { screenX: number; screenY: number } {
    const { space, crops, scene } = this.parts
    const crop = cell && crops.imageOn(cell.u, cell.v)
    if (crop) {
      shakeFeel(scene, [crop], BAG_FULL_SHAKE)
      const top = space.topOf(crop)
      return { screenX: top.x, screenY: top.y }
    }
    if (cell) {
      const at = space.cellOnScreen(cell.u, cell.v)
      return { screenX: at.x, screenY: at.y }
    }
    const farmer = space.farmerOnScreen()
    return { screenX: farmer.x, screenY: farmer.headTop }
  }

  /**
   * The server applied one of this player's commands. A harvest's stars and a new Nível are its call (the prediction
   * rolls no dice), so they show now, over the plot, not when the farmer pulled the crop.
   */
  answered(command: FarmCommand, outcome: CommandOutcome): void {
    const { clearing, feedback, space } = this.parts
    clearing.answered(command, outcome)
    const harvest = outcome.harvest
    if (command.type !== FARM_COMMAND.harvest || !harvest) return
    const at = space.cellOnScreen(command.u, command.v)
    // The new Nível first: with the menu or the Bolsa open the XP lands at once, and its show starts as it does.
    if (harvest.levelsGained > 0) {
      feedback.emit('levelUp', { from: harvest.level - harvest.levelsGained, to: harvest.level })
    }
    feedback.emit('harvestJudged', {
      stars: harvest.quality,
      xp: harvest.xp,
      restedXp: harvest.restedXp,
      screenX: at.x,
      screenY: at.y,
    })
  }

  private afterWork(outcome: PlotOutcome, job: WorkJob): void {
    const { plots, audio, feedback, store, space } = this.parts
    if (outcome.refusal) {
      this.refused(outcome.refusal, job, job.fromDrag, job.seedId)
      return
    }
    if (outcome.action === ACTION.plant && job.seedId) RECENT_SEEDS.note(job.seedId)
    const sound = soundOf(outcome.action)
    // An area's plots each played their own sound as they burst.
    if (sound && !outcome.worked) audio.playInRow(sound)
    const at = space.cellOnScreen(job.u, job.v)
    feedback.emit('worked', { energy: plots?.energyOfJob(job) ?? 0, screenX: at.x, screenY: at.y })
    if (outcome.action === ACTION.water && store.doc.tools.canCharges === 0) {
      const farmer = space.farmerOnScreen()
      feedback.emit('canEmptied', { screenX: farmer.x, screenY: farmer.headTop })
    }
    if (outcome.harvest) {
      feedback.emit('harvested', {
        itemId: outcome.harvest.itemId,
        qty: outcome.harvest.qty,
        screenX: at.x,
        screenY: at.y,
      })
    }
    const energy = energyAt(store.doc.energy, store.now())
    if (energy < LOW_ENERGY && !this.lowEnergyWarned) audio.play(SOUND.lowEnergy)
    this.lowEnergyWarned = energy < LOW_ENERGY
  }
}
