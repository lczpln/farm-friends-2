/** Weeds, rocks and trees, read from the wild sheets and the tree rules. */
import {
  BIOMES,
  BREJO_NODES,
  BREJO_SPOT,
  FORAGE,
  BIG_ROCK_PICKAXE_TIER,
  BIG_TREE_AXE_TIER,
  FALLEN_TREES,
  isBigTreeFrame,
  MATERIALS,
  STORM_DROPS,
  STUMP_SAPLING_LAST_MS,
  STUMP_TREE_SEED_ODDS,
  TREE_PLANT_ENERGY,
  TREE_SEED_GROWTH,
  TREE_SEEDS,
  TWIGS_REGROW_MS,
  WEEDS_SEED_ODDS,
  WILD_FRAME,
  wildSheetOf,
  stumpRegrowMs,
  spotOf,
  type WildTool,
} from '@ff2/shared'

/** One map frame of each kind the wiki lists, in the order shown. */
export const WILD_KINDS = [
  { key: 'weeds', frame: WILD_FRAME.weeds },
  { key: 'twigs', frame: WILD_FRAME.twigs },
  { key: 'smallTree', frame: WILD_FRAME.smallTree },
  { key: 'bigTree', frame: WILD_FRAME.bigTree },
  { key: 'pine', frame: WILD_FRAME.pine },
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
    gatheredAt: BREJO_NODES.some((node) => node.itemId === material.id) ? spotOf(BREJO_SPOT).name : undefined,
  }))

/** Each tree's seed: the size of its tree and when it grows, against its stump left in the ground. */
export const treeSeedRows = () =>
  TREE_SEEDS.map(({ id, name, sellPrice }) => {
    const { tree, ...growth } = TREE_SEED_GROWTH[id]
    return {
      id,
      name,
      sellPrice,
      ...growth,
      isBig: isBigTreeFrame(tree),
      stumpMs: stumpRegrowMs(tree),
    }
  })

export const wildFacts = {
  bigTreeTier: BIG_TREE_AXE_TIER,
  bigRockTier: BIG_ROCK_PICKAXE_TIER,
  /** How long before the tree is back its sapling shows. */
  stumpSaplingMs: STUMP_SAPLING_LAST_MS,
  plantEnergy: TREE_PLANT_ENERGY,
  stumpSeedOdds: STUMP_TREE_SEED_ODDS,
  weedsSeedOdds: WEEDS_SEED_ODDS,
  twigsRegrowMs: TWIGS_REGROW_MS,
  stormTwigsMin: STORM_DROPS.twigsMin,
  stormTwigsMax: STORM_DROPS.twigsMax,
  stormTreeOdds: STORM_DROPS.treeFallOdds,
} as const
