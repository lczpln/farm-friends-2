import { cropById, type CropState, type FarmTile, type PlayerDoc } from '@ff2/shared'

/**
 * The seeds the player planted last, which Plantar offers first (Lucas 2026-12-27): with more kinds in the Bolsa than
 * the arc shows, the quick ones of a lower Nível would never be seen. Kept while the game runs; before the first
 * planting it reads what stands in the ground, so coming back to a grown garden offers the same seeds again.
 */
export class RecentSeeds {
  /** Seed ids planted since the game opened, the last one first. */
  private readonly planted: string[] = []

  note(seedId: string): void {
    const known = this.planted.indexOf(seedId)
    if (known >= 0) this.planted.splice(known, 1)
    this.planted.unshift(seedId)
  }

  /** Every seed known to have been planted, the last one first. */
  lastFirst(doc: Pick<PlayerDoc, 'tiles' | 'estufa'>): string[] {
    return [...new Set([...this.planted, ...seedsInTheGround(doc)])]
  }
}

/** The seeds of the crops standing in the garden and the estufa, the last planted first. */
function seedsInTheGround({ tiles, estufa = {} }: Pick<PlayerDoc, 'tiles' | 'estufa'>): string[] {
  return [...Object.values(tiles), ...Object.values(estufa)]
    .map((tile: FarmTile) => tile.crop)
    .filter((crop): crop is CropState => crop !== null)
    .sort((a, b) => b.plantedAt - a.plantedAt)
    .flatMap(({ cropId }) => cropById(cropId)?.seedId ?? [])
}

/** One for the whole page, as the farm scene is made anew on every trip. */
export const RECENT_SEEDS = new RecentSeeds()
