import { CROPS } from './crops'
import { ITEM_KIND, type CropSheet, type ItemInfo } from './types'

const cropsById = new Map<string, CropSheet>(CROPS.map((crop) => [crop.id, crop]))
const cropsBySeed = new Map<string, CropSheet>(CROPS.map((crop) => [crop.seedId, crop]))

const items = new Map<string, ItemInfo>()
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

export function cropById(id: string): CropSheet | undefined {
  return cropsById.get(id)
}

/** The crop a seed item grows into. */
export function cropOfSeed(seedId: string): CropSheet | undefined {
  return cropsBySeed.get(seedId)
}

export function itemInfo(id: string): ItemInfo | undefined {
  return items.get(id)
}

/** Seeds a player of this level can buy and plant, in ladder order. */
export function seedsUnlockedAt(level: number): readonly CropSheet[] {
  return CROPS.filter((crop) => crop.unlockLevel <= level)
}
