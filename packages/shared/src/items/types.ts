/**
 * Items a player can hold. Item ids are also the atelier icon ids (export icones/icones.json), so the inventory
 * draws an item by its id. A crop's world piece shares the crop's id (art/pieces/<id>.json).
 */
export const ITEM_KIND = {
  machine: 'machine',
  seed: 'seed',
  rod: 'rod',
  bait: 'bait',
  crop: 'crop',
  fish: 'fish',
  /** What clearing the farm gives (lenha, capim): sold cheap, kept for repairs and crafts later. */
  material: 'material',
  /** What the mine gives (copper, silver, gold): smelted into bars, never sold to Danilo in the beta (mine.md). */
  ore: 'ore',
  /** A seed that grows a tree on grass, not a crop in a plot (#149, #150). */
  treeSeed: 'treeSeed',
  sapling: 'sapling',
  fruit: 'fruit',
  /** Bars smelted from ore (#173): what the forge's tool upgrades take (#170), never sold to Danilo. */
  bar: 'bar',
  /** Feed for hens, cows and goats: not resold, bought from Patricia or ground from milho and capim. */
  feed: 'feed',
  /** Eggs from the coop (#228): quality tiers like crops, sold in the shipping box. */
  egg: 'egg',
  /** Milk buckets from the barn (#241): quality tiers by the animal's streak, sold in the shipping box. */
  milk: 'milk',
  /** Cheese from the press (#241, #246): the milk's tier, sold in the shipping box. */
  cheese: 'cheese',
  /** Mayonnaise from its machine (#955): the egg's tier, sold in the shipping box. */
  mayonnaise: 'mayonnaise',
  flour: 'flour',
  baked: 'baked',
  /** What calls the player's horse (#888): theirs for good, as the bamboo rod. */
  whistle: 'whistle',
  /** What stands on the farm for its looks (#280): placed, or sold to Danilo, never on a stall nor given. */
  decoration: 'decoration',
} as const
/** Kinds the shipping box takes. */
export const SELLABLE_KINDS: readonly ItemKind[] = [
  ITEM_KIND.crop,
  ITEM_KIND.fish,
  ITEM_KIND.material,
  ITEM_KIND.treeSeed,
  ITEM_KIND.fruit,
  ITEM_KIND.egg,
  ITEM_KIND.milk,
  ITEM_KIND.flour,
  ITEM_KIND.baked,
  ITEM_KIND.cheese,
  ITEM_KIND.mayonnaise,
  ITEM_KIND.ore,
  ITEM_KIND.bar,
  ITEM_KIND.decoration,
]
export type ItemKind = (typeof ITEM_KIND)[keyof typeof ITEM_KIND]

/** How thirsty a crop is (crops-balance.md): a watering lasts longer for low-water crops. */
export const WATER_NEED = { low: 'low', medium: 'medium', high: 'high' } as const
export type WaterNeed = (typeof WATER_NEED)[keyof typeof WATER_NEED]

/**
 * The climate a crop likes (crop-seasons.md): full speed between `minC` and `maxC` °C; a crop that hates rain grows
 * slower in a wet month (fungus, until the M6 pests take over).
 */
export interface CropClimate {
  minC: number
  maxC: number
  hatesRain: boolean
  /** Shrugs a frost night off (#303): a hardy crop is not slowed by frost. */
  frostHardy: boolean
}

/**
 * What a crop is good for (#324, Lucas 2026-12-27). `steady` are the ladder's 17, which set the pace of XP and income;
 * the others are measured against the newest steady crop of their Nível and each trades one thing for another. Players
 * read `steady` and `fast` as one kind (`CROP_ROLE_LOOK`).
 */
export const CROP_ROLE = {
  steady: 'steady',
  /** About half the time: more réis an hour, less a harvest. */
  fast: 'fast',
  /** The same time: more réis, a little less XP. */
  reis: 'reis',
  /** The same time: more XP, fewer réis. */
  xp: 'xp',
} as const
export type CropRole = (typeof CROP_ROLE)[keyof typeof CROP_ROLE]

/** A crop of the ladder: what it costs, how long it grows, what it gives. Prices are base (quality 0). */
export interface CropSheet {
  /** Harvest item id, world piece id and icon id, e.g. "milho". */
  id: string
  /** Seed item id, e.g. "semente-milho". */
  seedId: string
  /** pt-BR name shown to the player. */
  name: string
  role: CropRole
  /** Wet time the crop needs from seed to ripe. */
  growMs: number
  /** Farm level (Nível) that unlocks the seed. */
  unlockLevel: number
  seedPrice: number
  sellPrice: number
  /** Units picked per harvest. */
  units: number
  /** Farm XP per harvest. */
  xp: number
  water: WaterNeed
  climate: CropClimate
  /** Growth stage names, seed first and ripe last (atelier frames `<id>_<stage>`). */
  stages: readonly string[]
}

export interface ItemInfo {
  id: string
  kind: ItemKind
  name: string
  /** The crop this item belongs to (the seed's crop, or the crop itself); none for other kinds. */
  cropId?: string
  /** What the shop pays per unit at quality 0. Seeds are not bought back. */
  sellPrice: number
}
