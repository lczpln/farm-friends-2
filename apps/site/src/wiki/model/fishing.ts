/** Fish, rods, baits and spots, read from the fishing catalogue. */
import {
  DAY_START_HOUR,
  NIGHT_START_HOUR,
  BAITS,
  FISHING_SHOP,
  MAX_BAIT_QTY,
  WORM_WAIT_SHARE,
  baitItemId,
  CAST_ENERGY,
  EXOTIC_FISH,
  FIRST_CATCH_ENERGY,
  FISH,
  PIRACEMA_END,
  RAIN_BITE_WAIT_SHARE,
  PIRACEMA_FISH,
  PIRACEMA_START,
  SPOTS,
  fishItemId,
  rodOf,
  type Fish,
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
  period: 'day' | 'night' | 'both'
  rain: boolean
}

/** The spots a player can reach today, and the fish that bite in them. */
export const OPEN_SPOTS = SPOTS.filter((spot) => !spot.afterBeta)
const isOpen = (id: string): boolean => OPEN_SPOTS.some((spot) => spot.id === id)
const openSpotsOf = (fish: Fish): SpotId[] => (Object.keys(fish.spots) as SpotId[]).filter(isOpen)
export const OPEN_FISH = FISH.filter((fish) => openSpotsOf(fish).length > 0)

function periodOf(fish: Fish): FishRow['period'] {
  const [day, night] = fish.spots.estrada!
  return day && night ? 'both' : day ? 'day' : 'night'
}

const spotName = (id: SpotId): string => SPOTS.find((spot) => spot.id === id)?.name ?? id

export function fishRows(): FishRow[] {
  return OPEN_FISH.map((fish) => ({
    id: fish.id,
    icon: fishItemId(fish),
    name: fish.name,
    rod: rodOf(fish.rod).name,
    sizeMin: fish.size[0],
    sizeMax: fish.size[1],
    price: fish.price,
    spots: openSpotsOf(fish).map(spotName),
    rarity: fish.rarity,
    piracema: PIRACEMA_FISH.has(fish.id),
    exotic: EXOTIC_FISH.has(fish.id),
    period: periodOf(fish),
    rain: fish.rain,
  }))
}

export const rodRows = () => FISHING_SHOP.filter((offer) => offer.kind === 'rod')

export function baitRows() {
  return BAITS.filter((bait) => FISHING_SHOP.some((offer) => offer.itemId === baitItemId(bait))).map((bait) => ({
    icon: baitItemId(bait),
    name: bait.name,
    level: bait.nivel,
    price: bait.price,
    attracts: Object.keys(bait.attracts).map((id) => {
      const fish = OPEN_FISH.find((candidate) => candidate.id === id)
      return { key: fish ? fishItemId(fish) : id, name: fish?.name ?? id }
    }),
  }))
}

export const spotRows = (): { id: SpotId; name: string; level: number }[] =>
  OPEN_SPOTS.map((spot) => ({ id: spot.id, name: spot.name, level: spot.level }))

export const fishingFacts = {
  dayStart: DAY_START_HOUR,
  nightStart: NIGHT_START_HOUR,
  castEnergy: CAST_ENERGY,
  wormWaitShare: WORM_WAIT_SHARE,
  can: MAX_BAIT_QTY,
  firstCatchEnergy: FIRST_CATCH_ENERGY,
  piracemaStart: PIRACEMA_START,
  piracemaEnd: PIRACEMA_END,
  rainBiteShare: RAIN_BITE_WAIT_SHARE,
} as const
