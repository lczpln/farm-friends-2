import { HORSE_WHISTLE } from '../constants/horses'
import { OVEN } from '../constants/oven'
import { STOVE } from '../constants/stove'
import { MONJOLO } from '../constants/monjolo'
import { MACHINES, MACHINE_IDS } from '../constants/machines'
import { AVAILABLE_BAITS, baitItemId, FISHING_SHOP, FISH, fishItemId, RODS, rodItemId } from '../fishing/catalogue'
import { DECORATION, decorationName } from '../decoration/catalogue'
import { decorationSellPrice } from '../decoration/sale'
import { CROPS } from './crops'
import { ORE_ITEM_IDS, ORE_ITEM_NAMES, ORE_SELL_PRICE } from '../mine/ores'
import { MATERIALS } from './materials'
import { ORCHARD } from './treeSapling'
import { TREE_SEEDS } from './treeSeed'
import { BAR_ITEM_IDS, BAR_ITEM_NAMES, BAR_SELL_PRICE } from './bars'
import { COOP_ITEM_ID } from './coop'
import { EGG_BASE_PRICE, MAYONNAISE_BASE_PRICE } from '../constants/coop'
import { BARN_ANIMAL, MILK_BASE_PRICE, type BarnAnimalKind } from '../constants/barn'
import { CHEESE_ITEM_OF, MILK_ITEM_OF, cheeseBasePrice } from './barn'
import { ITEM_KIND, SELLABLE_KINDS, type CropSheet, type ItemInfo } from './types'

const cropsById = new Map<string, CropSheet>(CROPS.map((crop) => [crop.id, crop]))
const cropsBySeed = new Map<string, CropSheet>(CROPS.map((crop) => [crop.seedId, crop]))

const items = new Map<string, ItemInfo>()
for (const id of MACHINE_IDS) items.set(id, { id, kind: ITEM_KIND.machine, name: MACHINES[id].name, sellPrice: 0 })
for (const crop of CROPS) {
  items.set(crop.id, { id: crop.id, kind: ITEM_KIND.crop, name: crop.name, cropId: crop.id, sellPrice: crop.sellPrice })
  items.set(crop.seedId, {
    id: crop.seedId,
    kind: ITEM_KIND.seed,
    name: `Semente de ${crop.name.toLowerCase()}`,
    cropId: crop.id,
    sellPrice: 0,
  })
}
for (const fish of FISH) {
  const id = fishItemId(fish)
  items.set(id, { id, kind: ITEM_KIND.fish, name: fish.name, sellPrice: fish.price })
}

for (const { itemId: id, kind, name, price } of FISHING_SHOP)
  if (kind === 'rod') items.set(id, { id, kind, name, sellPrice: price / 2 })

for (const bait of AVAILABLE_BAITS) {
  const id = baitItemId(bait)
  items.set(id, { id, kind: ITEM_KIND.bait, name: bait.name, sellPrice: 0 })
}

// A legacy equipped rod remains identifiable even when Ana does not sell it.
for (const rod of RODS) {
  const id = rodItemId(rod)
  if (!items.has(id)) items.set(id, { id, kind: ITEM_KIND.rod, name: rod.name, sellPrice: 0 })
}

for (const material of MATERIALS) {
  items.set(material.id, {
    id: material.id,
    kind: ITEM_KIND.material,
    name: material.name,
    sellPrice: material.sellPrice,
  })
}

for (const t of ORCHARD) {
  items.set(t.sapling, { id: t.sapling, kind: ITEM_KIND.sapling, name: 'Muda de ' + t.tree, sellPrice: 0 })
  items.set(t.fruit, { id: t.fruit, kind: ITEM_KIND.fruit, name: t.name, sellPrice: t.price })
}
for (const { id, name, sellPrice } of TREE_SEEDS) items.set(id, { id, kind: ITEM_KIND.treeSeed, name, sellPrice })

for (const id of ORE_ITEM_IDS) {
  items.set(id, { id, kind: ITEM_KIND.ore, name: ORE_ITEM_NAMES[id]!, sellPrice: ORE_SELL_PRICE[id]! })
}
for (const id of BAR_ITEM_IDS) {
  items.set(id, { id, kind: ITEM_KIND.bar, name: BAR_ITEM_NAMES[id]!, sellPrice: BAR_SELL_PRICE[id]! })
}

for (const { product, name, price } of [...OVEN.recipes, ...STOVE.recipes])
  items.set(product, { id: product, kind: ITEM_KIND.baked, name, sellPrice: price })
items.set(MONJOLO.product, { id: MONJOLO.product, kind: ITEM_KIND.flour, name: 'Fubá', sellPrice: MONJOLO.price })
items.set(COOP_ITEM_ID.racao, { id: COOP_ITEM_ID.racao, kind: ITEM_KIND.feed, name: 'Ração', sellPrice: 0 })
items.set(COOP_ITEM_ID.ovo, { id: COOP_ITEM_ID.ovo, kind: ITEM_KIND.egg, name: 'Ovo', sellPrice: EGG_BASE_PRICE })
items.set(COOP_ITEM_ID.maionese, {
  id: COOP_ITEM_ID.maionese,
  kind: ITEM_KIND.mayonnaise,
  name: 'Maionese',
  sellPrice: MAYONNAISE_BASE_PRICE,
})

items.set(HORSE_WHISTLE.itemId, {
  id: HORSE_WHISTLE.itemId,
  kind: ITEM_KIND.whistle,
  name: HORSE_WHISTLE.name,
  sellPrice: 0,
})

for (const piece of DECORATION)
  items.set(piece.id, {
    id: piece.id,
    kind: ITEM_KIND.decoration,
    name: decorationName(piece),
    sellPrice: decorationSellPrice(piece),
  })

/** Shown names of each kind's milk and cheese (#241). */
const BARN_ITEM_NAMES: Readonly<Record<BarnAnimalKind, { milk: string; cheese: string }>> = {
  vaca: { milk: 'Leite de vaca', cheese: 'Queijo' },
  cabra: { milk: 'Leite de cabra', cheese: 'Queijo de cabra' },
}
for (const kind of Object.values(BARN_ANIMAL)) {
  const milk = MILK_ITEM_OF[kind]
  const cheese = CHEESE_ITEM_OF[kind]
  const names = BARN_ITEM_NAMES[kind]
  items.set(milk, { id: milk, kind: ITEM_KIND.milk, name: names.milk, sellPrice: MILK_BASE_PRICE[kind] })
  items.set(cheese, { id: cheese, kind: ITEM_KIND.cheese, name: names.cheese, sellPrice: cheeseBasePrice(kind) })
}

export function cropById(id: string): CropSheet | undefined {
  return cropsById.get(id)
}

/** The crop a seed item grows into. */
export function cropOfSeed(seedId: string): CropSheet | undefined {
  return cropsBySeed.get(seedId)
}

/** Every item the game knows, in catalogue order (checks that must hold for all of them, like the footer's width). */
export function catalogueItems(): readonly ItemInfo[] {
  return [...items.values()]
}

export function itemInfo(id: string): ItemInfo | undefined {
  return items.get(id)
}

/**
 * The name of anything a player can hold, decorations too: every screen, letter and notification asks here. An item
 * left out of the catalogue shows its id, never a crash (`everyItem.test.ts` fails first).
 */
export function itemName(id: string): string {
  return items.get(id)?.name ?? id
}

/** Whether the shipping box takes this item. */
export function isSellableItem(id: string): boolean {
  const info = items.get(id)
  if (info === undefined) return false
  return (info.kind === ITEM_KIND.rod && info.sellPrice > 0) || SELLABLE_KINDS.includes(info.kind)
}

/** Seeds a player of this level can buy and plant, in ladder order. */
export function seedsUnlockedAt(level: number): readonly CropSheet[] {
  return CROPS.filter((crop) => crop.unlockLevel <= level)
}
