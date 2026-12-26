import {
  applyTilesToGround,
  checkHarvest,
  checkRipe,
  checkPlant,
  treeForSapling,
  checkPlantTree,
  checkTill,
  checkWater,
  cropOfSeed,
  ENERGY_COST,
  energyAt,
  FARM_COMMAND,
  FARM_REFUSAL,
  areaCost,
  farmContext,
  estufaContext,
  INTERIOR_MAP,
  GROUND_TERRAIN,
  seasonGrowth,
  planTill,
  planWater,
  takesWater,
  workArea,
  tileKey,
  TREE_PLANT_ENERGY,
  type FarmContext,
  type FarmRefusal,
  type Ground,
  type GrowthSpeed,
  type HarvestYield,
  type PlayerCommand,
  type WorkArea,
  countOf,
} from '@ff2/shared'
import { AREA_TOOL_OF } from '../constants/workArea'
import type { PreviewCell } from './AreaPreview'
import type { Cell } from '../interaction/SoilPainter'
import { ACTION, type ActionId } from '../constants/interaction'
import type { GroundLayer } from '../world/GroundLayer'
import type { CropLayer } from './CropLayer'
import type { FarmSession } from './FarmSession'
import type { WaterOutlines } from './WaterOutlines'
import { canRunsDry, newAreaPlots } from './workBudget'

/** Plot work the farmer can be sent to do (way 3 marks, the seed arc, double-tap harvest). */
export interface PlotJob {
  u: number
  v: number
  action: ActionId
  /** The seed to plant, for `plant`. */
  seedId?: string
  /** The hoe's or the can's work area around the cell (#401); one plot when missing. */
  area?: WorkArea
  /** For an area: the plots it will work that no earlier mark covers, centre first (set by `check`). */
  cells?: Cell[]
  /** For an area: what those plots cost at once (set by `check`). */
  energy?: number
}

export type PlotOutcome = {
  action: ActionId
  refusal: FarmRefusal | null
  harvest?: HarvestYield
  /** The plots an area worked, centre first (#401). */
  worked?: Cell[]
}

const ENERGY_BY_ACTION: Partial<Record<ActionId, number>> = {
  [ACTION.till]: ENERGY_COST.till,
  [ACTION.plant]: ENERGY_COST.plant,
  [ACTION.water]: ENERGY_COST.water,
  [ACTION.harvest]: ENERGY_COST.harvest,
  [ACTION.plantTree]: TREE_PLANT_ENERGY,
}

/**
 * The farm's plots on the client: checks marks with the shared farm rules, sends the farmer's work as intents
 * through the session (predicted at once, then confirmed or undone by the server) and keeps the ground and
 * the crops on screen in step with the doc.
 */
export class FarmPlots {
  private canInHand = false
  /** Cells tilled on the map itself, before any doc tile: with the doc's tilled tiles, every plot there may be. */
  private readonly mapTilled: Cell[]

  constructor(
    private readonly session: FarmSession,
    private readonly groundLayer: GroundLayer,
    private readonly crops: CropLayer,
    private readonly waterOutlines: WaterOutlines,
    private readonly onTill?: () => void,
  ) {
    this.mapTilled = tilledCellsOf(session.ground)
    this.refresh()
  }

  private get store() {
    return this.session.store
  }

  private context(): FarmContext {
    const { ground, wilds, fieldOrigin } = this.session
    const ctx = farmContext({ doc: this.store.doc, ground, wilds, fieldOrigin }, this.store.now())
    return ctx.doc.location.mapId === INTERIOR_MAP.estufa ? (estufaContext(ctx) ?? ctx) : ctx
  }

  /** The farm's seasons: growth speed by its biome and the Brazil calendar month. */
  private growth(): GrowthSpeed {
    return seasonGrowth(this.store.doc.farm.biome)
  }

  /** Energy a kind of plot work costs on one plot. */
  energyOf(action: ActionId): number {
    return ENERGY_BY_ACTION[action] ?? 0
  }

  /** Energy a job costs: an area's planned cost, else one plot's. */
  energyOfJob(job: PlotJob): number {
    return job.energy ?? this.energyOf(job.action)
  }

  /** The plots a job covers: an area's planned ones, else its own cell. */
  cellsOf(job: PlotJob): Cell[] {
    return job.cells ?? [{ u: job.u, v: job.v }]
  }

  /**
   * Whether a job can be marked now, on top of work already waiting: the rules allow it and the bar and the bag
   * hold enough for everything marked (energy, seeds, the can's water).
   */
  check(job: PlotJob, waiting: readonly PlotJob[]): FarmRefusal | null {
    const ctx = this.context()
    if (job.area) return this.checkArea(ctx, job, waiting)
    const refusal = this.checkOne(ctx, job, waiting)
    if (refusal) return refusal
    if (this.waitingEnergy(waiting) + this.energyOf(job.action) > energyAt(ctx.doc.energy, ctx.now)) return 'no-energy'
    if (canRunsDry(ctx.doc.tools.canCharges, job, waiting)) return 'can-empty'
    if (job.seedId) {
      const seeds = 1 + waiting.filter((other) => other.seedId === job.seedId).length
      const held = countOf(ctx.doc.inventory, job.seedId)
      if (seeds > held) return 'no-seed'
    }
    return null
  }

  /**
   * An area mark (#401): the plots of its shape the rules would work and no earlier mark covers (a drag never pays a plot
   * twice), the can's water left after the marks before it, and the bar paying the whole area on top of them. Sets the
   * job's `cells` and `energy`; an area with no new plot is refused (and costs nothing).
   */
  private checkArea(ctx: FarmContext, job: PlotJob, waiting: readonly PlotJob[]): FarmRefusal | null {
    const tool = AREA_TOOL_OF[job.action]
    if (!tool || !job.area) return FARM_REFUSAL.cannotTill
    const plan = tool === 'enxada' ? planTill(ctx, job.u, job.v, job.area) : planWater(ctx, job.u, job.v, job.area)
    if (plan.refusal && plan.refusal !== FARM_REFUSAL.noEnergy) return plan.refusal
    let charges = Number.POSITIVE_INFINITY
    if (tool === 'regador') {
      const used = waiting.reduce(
        (sum, other) => sum + (other.action === job.action ? this.cellsOf(other).length : 0),
        0,
      )
      charges = ctx.doc.tools.canCharges - used
      if (charges < 1) return FARM_REFUSAL.canEmpty
    }
    const cells = newAreaPlots(
      plan.cells,
      waiting.flatMap((other) => this.cellsOf(other)),
      charges,
    )
    if (cells.length === 0) return FARM_REFUSAL.occupied
    const energy = areaCost(tool, job.area.shape, cells.length)
    if (this.waitingEnergy(waiting) + energy > energyAt(ctx.doc.energy, ctx.now)) return FARM_REFUSAL.noEnergy
    job.cells = cells
    job.energy = energy
    return null
  }

  /**
   * What an area mark here would do now (#401), for the outline before it lands: every plot of its shape, those it
   * would skip marked, and what it would cost (0 when it would work none).
   */
  previewArea(job: PlotJob, waiting: readonly PlotJob[]): { cells: PreviewCell[]; energy: number } {
    if (!job.area) return { cells: [], energy: 0 }
    const probe: PlotJob = { u: job.u, v: job.v, action: job.action, area: job.area }
    const refusal = this.check(probe, waiting)
    const worked = new Set((refusal ? [] : (probe.cells ?? [])).map((c) => tileKey(c.u, c.v)))
    const cells = workArea(job.u, job.v, job.area).map((c) => ({ ...c, skipped: !worked.has(tileKey(c.u, c.v)) }))
    return { cells, energy: refusal ? 0 : (probe.energy ?? 0) }
  }

  private waitingEnergy(waiting: readonly PlotJob[]): number {
    return waiting.reduce((sum, other) => sum + this.energyOfJob(other), 0)
  }

  /** The farmer reached the cell: send the intent, then redraw what it changed. */
  perform(job: PlotJob): PlotOutcome {
    const command = commandOf(job)
    if (!command) return { action: job.action, refusal: 'cannot-till' }
    const outcome = this.session.run(command)
    if (!outcome.refusal && this.store.doc.location.mapId !== INTERIOR_MAP.estufa) {
      for (const cell of outcome.worked ?? [job]) this.groundLayer.refresh(cell.u, cell.v)
      this.refresh()
      if (job.action === ACTION.till) this.onTill?.()
    }
    return { action: job.action, refusal: outcome.refusal, harvest: outcome.harvest, worked: outcome.worked }
  }

  /** Which plot actions make sense on this cell now, in bubble order. */
  actionsAt(u: number, v: number, actions: readonly ActionId[]): ActionId[] {
    const ctx = this.context()
    return actions.filter((action) => {
      // Planting is offered on any tilled empty plot: the seed arc says which seeds there are.
      if (action === ACTION.plant) {
        const refusal = this.checkOne(ctx, { u, v, action, seedId: anySeed(ctx) })
        return refusal !== 'not-tilled' && refusal !== 'occupied'
      }
      if (!this.isPlotAction(action)) return true
      const refusal = this.checkOne(ctx, { u, v, action })
      // A full Bolsa still offers Colher: the tap says why nothing happens (#410).
      return refusal === null || refusal === 'no-energy' || refusal === 'can-empty' || refusal === 'bag-full'
    })
  }

  /** The can came out of the Bolsa or went back (#154): the plots that take water are outlined while it is out. */
  holdCan(inHand: boolean): void {
    if (inHand === this.canInHand) return
    this.canInHand = inHand
    if (inHand) this.waterOutlines.show(this.cellsTakingWater())
    else this.waterOutlines.hide()
  }

  /** Cells outlined as taking water (scripted checks). */
  get waterOutlined(): string[] {
    return this.waterOutlines.cells
  }

  isRipe(u: number, v: number): boolean {
    return checkRipe(this.context(), u, v) === null
  }

  /** Brings wetness (water runs out) and crop stages up to now. Cheap: a pass over the worked tiles. */
  refresh(): void {
    const now = this.store.now()
    for (const cell of applyTilesToGround(this.session.ground, this.store.doc, now)) {
      this.groundLayer.refresh(cell.u, cell.v)
    }
    this.crops.sync(this.store.doc.tiles, now, this.growth())
    // A watered plot loses its outline as the water lands; a plot drying past the rewater line gains one.
    if (this.canInHand) this.waterOutlines.show(this.cellsTakingWater())
  }

  /** Every plot the can would water now (#154). */
  private cellsTakingWater(): Cell[] {
    const ctx = this.context()
    const seen = new Set<string>()
    const cells: Cell[] = []
    const consider = (u: number, v: number): void => {
      const key = tileKey(u, v)
      if (seen.has(key)) return
      seen.add(key)
      if (takesWater(ctx, u, v)) cells.push({ u, v })
    }
    if (ctx.estufaSide === undefined) for (const cell of this.mapTilled) consider(cell.u, cell.v)
    for (const key of Object.keys(ctx.estufaSide === undefined ? ctx.doc.tiles : (ctx.doc.estufa ?? {}))) {
      const [u, v] = key.split(',').map(Number) as [number, number]
      consider(u, v)
    }
    return cells
  }

  private isPlotAction(action: ActionId): boolean {
    return action in ENERGY_BY_ACTION
  }

  private checkOne(ctx: FarmContext, job: PlotJob, waiting: readonly PlotJob[] = []): FarmRefusal | null {
    if (job.action === ACTION.till) return checkTill(ctx, job.u, job.v)
    if (job.action === ACTION.water) return checkWater(ctx, job.u, job.v)
    if (job.action === ACTION.harvest) return checkHarvest(ctx, job.u, job.v)
    if (job.action === ACTION.plant) return checkPlant(ctx, job.u, job.v, job.seedId ?? '')
    if (job.action === ACTION.plantTree) {
      // Seeds marked but not planted yet keep their room too (#150).
      const sown = waiting.filter((other) => other.action === job.action)
      return checkPlantTree(ctx, job.u, job.v, sown, job.seedId)
    }
    return null
  }
}

/** The cells of a ground that are tilled soil. */
function tilledCellsOf(ground: Ground): Cell[] {
  const cells: Cell[] = []
  for (let v = 0; v < ground.height; v++) {
    for (let u = 0; u < ground.width; u++) {
      if (ground.terrainOf(u, v) === GROUND_TERRAIN.tilled) cells.push({ u, v })
    }
  }
  return cells
}

/** Some seed in the bag, to ask "could anything be planted here?" (or none). */
function anySeed(ctx: FarmContext): string {
  return ctx.doc.inventory.find((stack) => cropOfSeed(stack.itemId))?.itemId ?? ''
}

/** The farm command a piece of plot work sends. */
function commandOf(job: PlotJob): PlayerCommand | null {
  const { u, v } = job
  const area = job.area && job.area.shape !== 'one' ? { area: job.area } : {}
  if (job.action === ACTION.till) return { type: FARM_COMMAND.till, u, v, ...area }
  if (job.action === ACTION.water) return { type: FARM_COMMAND.water, u, v, ...area }
  if (job.action === ACTION.harvest) return { type: FARM_COMMAND.harvest, u, v }
  if (job.action === ACTION.plant) return { type: FARM_COMMAND.plant, u, v, seedId: job.seedId ?? '' }
  if (job.action === ACTION.plantTree)
    return { type: FARM_COMMAND.plantTree, u, v, ...(treeForSapling(job.seedId) && { sapling: job.seedId }) }
  return null
}
