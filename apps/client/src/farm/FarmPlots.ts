import {
  applyTilesToGround,
  checkHarvest,
  checkPlant,
  checkTill,
  checkWater,
  cropOfSeed,
  ENERGY_COST,
  energyAt,
  harvestPlot,
  plantSeed,
  seasonGrowth,
  tillPlot,
  waterPlot,
  type FarmContext,
  type FarmRefusal,
  type Ground,
  type GrowthSpeed,
  type HarvestYield,
} from '@ff2/shared'
import { ACTION, type ActionId } from '../constants/interaction'
import type { PlayerStore } from '../state/PlayerStore'
import type { GroundLayer } from '../world/GroundLayer'
import type { CropLayer } from './CropLayer'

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
}

/**
 * The farm's plots on the client: runs the shared farm rules on the player doc (offline truth in M2, prediction
 * from M3) and keeps the ground and the crops on screen in step with it.
 */
export class FarmPlots {
  constructor(
    private readonly store: PlayerStore,
    private readonly ground: Ground,
    private readonly groundLayer: GroundLayer,
    private readonly crops: CropLayer,
  ) {
    this.refresh()
  }

  private context(): FarmContext {
    return { doc: this.store.doc, ground: this.ground, now: this.store.now(), growth: this.growth() }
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
   * hold enough for everything marked.
   */
  check(job: PlotJob, waiting: readonly PlotJob[]): FarmRefusal | null {
    const ctx = this.context()
    const refusal = this.checkOne(ctx, job)
    if (refusal) return refusal
    const energy = waiting.reduce((sum, other) => sum + this.energyOf(other.action), this.energyOf(job.action))
    if (energy > energyAt(ctx.doc.energy, ctx.now)) return 'no-energy'
    if (job.seedId) {
      const seeds = 1 + waiting.filter((other) => other.seedId === job.seedId).length
      const held = ctx.doc.inventory.find((s) => s.itemId === job.seedId && s.quality === 0)?.qty ?? 0
      if (seeds > held) return 'no-seed'
    }
    return null
  }

  /** The farmer reached the cell: apply the rule, then redraw. */
  perform(job: PlotJob): PlotOutcome {
    const ctx = this.context()
    let refusal: FarmRefusal | null
    let harvest: HarvestYield | undefined
    if (job.action === ACTION.till) refusal = tillPlot(ctx, job.u, job.v)
    else if (job.action === ACTION.water) refusal = waterPlot(ctx, job.u, job.v)
    else if (job.action === ACTION.plant) refusal = plantSeed(ctx, job.u, job.v, job.seedId ?? '')
    else if (job.action === ACTION.harvest) {
      const result = harvestPlot(ctx, job.u, job.v)
      refusal = typeof result === 'string' ? result : null
      if (typeof result !== 'string') harvest = result
    } else refusal = 'cannot-till'
    if (!refusal) {
      this.groundLayer.refresh(job.u, job.v)
      this.store.changed()
      this.refresh()
    }
    return { action: job.action, refusal, harvest }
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
      return refusal === null || refusal === 'no-energy' || refusal === 'can-empty'
    })
  }

  isRipe(u: number, v: number): boolean {
    return checkHarvest(this.context(), u, v) === null
  }

  /** Brings wetness (water runs out) and crop stages up to now. Cheap: a pass over the worked tiles. */
  refresh(): void {
    const now = this.store.now()
    for (const cell of applyTilesToGround(this.ground, this.store.doc, now)) this.groundLayer.refresh(cell.u, cell.v)
    this.crops.sync(this.store.doc.tiles, now, this.growth())
  }

  private isPlotAction(action: ActionId): boolean {
    return action in ENERGY_BY_ACTION
  }

  private checkOne(ctx: FarmContext, job: PlotJob): FarmRefusal | null {
    if (job.action === ACTION.till) return checkTill(ctx, job.u, job.v)
    if (job.action === ACTION.water) return checkWater(ctx, job.u, job.v)
    if (job.action === ACTION.harvest) return checkHarvest(ctx, job.u, job.v)
    if (job.action === ACTION.plant) return checkPlant(ctx, job.u, job.v, job.seedId ?? '')
    return null
  }
}

/** Some seed in the bag, to ask "could anything be planted here?" (or none). */
function anySeed(ctx: FarmContext): string {
  return ctx.doc.inventory.find((stack) => cropOfSeed(stack.itemId))?.itemId ?? ''
}
