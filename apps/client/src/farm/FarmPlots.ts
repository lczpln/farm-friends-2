import {
  areTreesTooClose,
  applyTilesToGround,
  checkHarvest,
  checkRipe,
  checkPlant,
  checkPlantTree,
  checkTill,
  checkWater,
  cropOfSeed,
  ENERGY_COST,
  energyAt,
  FARM_COMMAND,
  FARM_REFUSAL,
  farmContext,
  GROUND_TERRAIN,
  seasonGrowth,
  takesWater,
  tileKey,
  TREE_PLANT_ENERGY,
  type FarmContext,
  type FarmRefusal,
  type Ground,
  type GrowthSpeed,
  type HarvestYield,
  type PlayerCommand,
  countOf,
} from '@ff2/shared'
import type { Cell } from '../interaction/SoilPainter'
import { ACTION, type ActionId } from '../constants/interaction'
import type { GroundLayer } from '../world/GroundLayer'
import type { CropLayer } from './CropLayer'
import type { FarmSession } from './FarmSession'
import type { WaterOutlines } from './WaterOutlines'
import { canRunsDry } from './workBudget'

/** Plot work the farmer can be sent to do (way 3 marks, the seed arc, double-tap harvest). */
export interface PlotJob {
  u: number
  v: number
  action: ActionId
  /** The seed to plant, for `plant`. */
  seedId?: string
}

export type PlotOutcome = { action: ActionId; refusal: FarmRefusal | null; harvest?: HarvestYield }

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
    return farmContext({ doc: this.store.doc, ground, wilds, fieldOrigin }, this.store.now())
  }

  /** The farm's seasons: growth speed by its biome and the Brazil calendar month. */
  private growth(): GrowthSpeed {
    return seasonGrowth(this.store.doc.farm.biome)
  }

  /** Energy a job costs. */
  energyOf(action: ActionId): number {
    return ENERGY_BY_ACTION[action] ?? 0
  }

  /**
   * Whether a job can be marked now, on top of work already waiting: the rules allow it and the bar and the bag
   * hold enough for everything marked (energy, seeds, the can's water).
   */
  check(job: PlotJob, waiting: readonly PlotJob[]): FarmRefusal | null {
    const ctx = this.context()
    const refusal = this.checkOne(ctx, job)
    if (refusal) return refusal
    // Seeds marked but not planted yet keep their room too (#150).
    if (
      job.action === ACTION.plantTree &&
      waiting.some((other) => other.action === job.action && areTreesTooClose(other, job))
    ) {
      return FARM_REFUSAL.noRoomForTree
    }
    const energy = waiting.reduce((sum, other) => sum + this.energyOf(other.action), this.energyOf(job.action))
    if (energy > energyAt(ctx.doc.energy, ctx.now)) return 'no-energy'
    if (canRunsDry(ctx.doc.tools.canCharges, job, waiting)) return 'can-empty'
    if (job.seedId) {
      const seeds = 1 + waiting.filter((other) => other.seedId === job.seedId).length
      const held = countOf(ctx.doc.inventory, job.seedId)
      if (seeds > held) return 'no-seed'
    }
    return null
  }

  /** The farmer reached the cell: send the intent, then redraw what it changed. */
  perform(job: PlotJob): PlotOutcome {
    const command = commandOf(job)
    if (!command) return { action: job.action, refusal: 'cannot-till' }
    const outcome = this.session.run(command)
    if (!outcome.refusal) {
      this.groundLayer.refresh(job.u, job.v)
      this.refresh()
      if (job.action === ACTION.till) this.onTill?.()
    }
    return { action: job.action, refusal: outcome.refusal, harvest: outcome.harvest }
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
    for (const cell of this.mapTilled) consider(cell.u, cell.v)
    for (const key of Object.keys(ctx.doc.tiles)) {
      const [u, v] = key.split(',').map(Number) as [number, number]
      consider(u, v)
    }
    return cells
  }

  private isPlotAction(action: ActionId): boolean {
    return action in ENERGY_BY_ACTION
  }

  private checkOne(ctx: FarmContext, job: PlotJob): FarmRefusal | null {
    if (job.action === ACTION.till) return checkTill(ctx, job.u, job.v)
    if (job.action === ACTION.water) return checkWater(ctx, job.u, job.v)
    if (job.action === ACTION.harvest) return checkHarvest(ctx, job.u, job.v)
    if (job.action === ACTION.plant) return checkPlant(ctx, job.u, job.v, job.seedId ?? '')
    if (job.action === ACTION.plantTree) return checkPlantTree(ctx, job.u, job.v)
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
  if (job.action === ACTION.till) return { type: FARM_COMMAND.till, u, v }
  if (job.action === ACTION.water) return { type: FARM_COMMAND.water, u, v }
  if (job.action === ACTION.harvest) return { type: FARM_COMMAND.harvest, u, v }
  if (job.action === ACTION.plant) return { type: FARM_COMMAND.plant, u, v, seedId: job.seedId ?? '' }
  if (job.action === ACTION.plantTree) return { type: FARM_COMMAND.plantTree, u, v }
  return null
}
