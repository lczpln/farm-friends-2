/** Weeds, rocks and trees, read from the wild sheets and the tree rules. */
import {
  BIOMES,
  FORAGE,
  BIG_ROCK_PICKAXE_TIER,
  BIG_TREE_AXE_TIER,
  FALLEN_TREES,
  MATERIALS,
  STORM_DROPS,
  STUMP_TREE_SEED_ODDS,
  TREE_PLANT_ENERGY,
  TREE_SEED_GROW_MS,
  TREE_SEED_SAPLING_AT_MS,
  TREE_SEED_SPROUT_AT_MS,
  TREE_STUMP_REGROW_MS,
  TREE_STUMP_SAPLING_AT_MS,
  TWIGS_REGROW_MS,
  WEEDS_SEED_ODDS,
  WILD_FRAME,
  wildSheetOf,
  type WildTool,
} from '@ff2/shared'

/** One map frame of each kind the wiki lists, in the order shown. */
export const WILD_KINDS = [
  { key: 'weeds', frame: WILD_FRAME.weeds },
  { key: 'twigs', frame: WILD_FRAME.twigs },
  { key: 'smallTree', frame: WILD_FRAME.smallTree },
  { key: 'bigTree', frame: 'arvore' },
  { key: 'stump', frame: WILD_FRAME.stump },
  { key: 'fallenTree', frame: FALLEN_TREES[0]!.frame },
  { key: 'smallRock', frame: WILD_FRAME.smallRock },
  { key: 'bigRock', frame: WILD_FRAME.bigRock },
] as const
export type WildKey = (typeof WILD_KINDS)[number]['key']

export interface WildRow {
  key: WildKey
  /** The material it gives, also its picture. */
  dropId: string
  tool: WildTool | null
  minTier: number
  hits: number
  energyPerHit: number
  dropName: string
  dropMin: number
  dropMax: number
}

export function wildRows(): WildRow[] {
  return WILD_KINDS.flatMap(({ key, frame }) => {
    const sheet = wildSheetOf(frame)
    if (!sheet) return []
    return [
      {
        key,
        dropId: sheet.drops.itemId,
        tool: sheet.tool,
        minTier: sheet.minTier,
        hits: sheet.hits,
        energyPerHit: sheet.energyPerHit,
        dropName: MATERIALS.find((material) => material.id === sheet.drops.itemId)?.name ?? sheet.drops.itemId,
        dropMin: sheet.drops.min,
        dropMax: sheet.drops.max,
      },
    ]
  })
}

/** What each loose material sells for, and what gives it: things on the ground, or the kind of farm it grows on. */
export const materialRows = () =>
  MATERIALS.map((material) => ({
    ...material,
    from: wildRows()
      .filter((row) => row.dropId === material.id)
      .map((row) => row.key),
    biome: BIOMES.find((biome) => FORAGE[biome] === material.id),
  }))

export const wildFacts = {
  bigTreeTier: BIG_TREE_AXE_TIER,
  bigRockTier: BIG_ROCK_PICKAXE_TIER,
  stumpRegrowMs: TREE_STUMP_REGROW_MS,
  /** How long before the tree is back its sapling shows. */
  stumpSaplingMs: TREE_STUMP_REGROW_MS - TREE_STUMP_SAPLING_AT_MS,
  seedGrowMs: TREE_SEED_GROW_MS,
  seedSproutAtMs: TREE_SEED_SPROUT_AT_MS,
  seedSaplingAtMs: TREE_SEED_SAPLING_AT_MS,
  plantEnergy: TREE_PLANT_ENERGY,
  stumpSeedOdds: STUMP_TREE_SEED_ODDS,
  weedsSeedOdds: WEEDS_SEED_ODDS,
  twigsRegrowMs: TWIGS_REGROW_MS,
  stormTwigsMin: STORM_DROPS.twigsMin,
  stormTwigsMax: STORM_DROPS.twigsMax,
  stormTreeOdds: STORM_DROPS.treeFallOdds,
} as const
