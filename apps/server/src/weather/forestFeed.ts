import { FOREST_FULL_POOL, farmTreeBalance, forestPool, forestShare, type EpochMs, type Ground } from '@ff2/shared'
import type { FarmWorld, FarmWorlds } from '../rooms/farmWorld'
import type { GameStore } from '../store/GameStore'

export interface ForestFeedOptions {
  store: GameStore
  worlds: FarmWorlds
  /** The game clock (epoch ms). */
  now: () => EpochMs
  /** Trees standing on the Morro de todos. Until its room counts them the untouched hill stands (#320). */
  hillStanding?: () => number
}

/**
 * The forest's share for the sky (#319): the Morro's trees plus every farm's capped balance, read from the farms' docs
 * so a restart, a stump growing back while its owner is away and a felled tree all count with nothing to keep in step.
 * Nothing here touches the weather: `WeatherService` hands the share to the model's tree cover at its next step.
 */
export class ForestFeed {
  private readonly grounds = new Map<FarmWorld, Ground>()

  constructor(private readonly options: ForestFeedOptions) {}

  /** The pool right now. */
  pool(): number {
    const { store, worlds, now } = this.options
    const at = now()
    const balances: number[] = []
    for (const doc of store.allPlayers()) {
      const world = worlds.of(doc.farm.biome)
      balances.push(farmTreeBalance(doc, this.groundOf(world), world.wilds, at))
    }
    return forestPool(this.options.hillStanding?.() ?? FOREST_FULL_POOL, balances)
  }

  /** The share of the full forest (0 to 1) the pool is. */
  share(): number {
    return forestShare(this.pool())
  }

  /** The map's own ground, read-only: a tilled cell is told by the doc first. */
  private groundOf(world: FarmWorld): Ground {
    let ground = this.grounds.get(world)
    if (!ground) {
      ground = world.newGround()
      this.grounds.set(world, ground)
    }
    return ground
  }
}
