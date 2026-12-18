/** Fish, rods, baits and spots, read from the fishing catalogue. */
import {
  BAITS,
  BIG_FISH_CM,
  BIG_FISH_FACTOR,
  CAST_ENERGY,
  EXOTIC_FISH,
  FIRST_CATCH_ENERGY,
  FISH,
  PIRACEMA_END,
  RAIN_BITE_WAIT_SHARE,
  PIRACEMA_FISH,
  PIRACEMA_START,
  RODS,
  SPOTS,
  fishItemId,
  rodOf,
  type RodId,
  type SpotId,
} from '@ff2/shared'

export interface FishRow {
  id: string
  icon: string
  name: string
  rod: string
  sizeMin: number
  sizeMax: number
  price: number
  spots: string[]
  rarity: string
  piracema: boolean
  exotic: boolean
}

const spotName = (id: SpotId): string => SPOTS.find((spot) => spot.id === id)?.name ?? id

export function fishRows(): FishRow[] {
  return FISH.map((fish) => ({
    id: fish.id,
    icon: fishItemId(fish),
    name: fish.name,
    rod: rodOf(fish.rod).name,
    sizeMin: fish.size[0],
    sizeMax: fish.size[1],
    price: fish.price,
    spots: (Object.keys(fish.spots) as SpotId[]).map(spotName),
    rarity: fish.rarity,
    piracema: PIRACEMA_FISH.has(fish.id),
    exotic: EXOTIC_FISH.has(fish.id),
  }))
}

export function rodRows(): { id: RodId; name: string; level: number; bigFactor: number }[] {
  return RODS.map((rod) => ({ id: rod.id, name: rod.name, level: rod.nivel, bigFactor: BIG_FISH_FACTOR[rod.id] }))
}

export function baitRows(): { id: string; name: string; price: number; attracts: string[] }[] {
  return BAITS.map((bait) => ({
    id: bait.id,
    name: bait.name,
    price: bait.price,
    attracts: Object.keys(bait.attracts).map((id) => FISH.find((fish) => fish.id === id)?.name ?? id),
  }))
}

export const spotRows = (): { id: SpotId; name: string; level: number }[] =>
  SPOTS.map((spot) => ({ id: spot.id, name: spot.name, level: spot.level }))

export const fishingFacts = {
  castEnergy: CAST_ENERGY,
  bigFishCm: BIG_FISH_CM,
  firstCatchEnergy: FIRST_CATCH_ENERGY,
  piracemaStart: PIRACEMA_START,
  piracemaEnd: PIRACEMA_END,
  rainBiteShare: RAIN_BITE_WAIT_SHARE,
} as const
