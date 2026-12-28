import { CROPS, type CropSheet } from '@ff2/shared'

/**
 * The seeds in the order Tia Lurdinha's stall shows them (Lucas 2026-12-27): the ones this Nível may buy from the
 * newest to the oldest, so a seed just unlocked stands first, then the locked ones, the next to unlock first.
 */
export function stallSeeds(level: number): CropSheet[] {
  const isOpen = (crop: CropSheet) => crop.unlockLevel <= level
  const open = CROPS.filter(isOpen).sort((a, b) => b.unlockLevel - a.unlockLevel)
  return [...open, ...CROPS.filter((crop) => !isOpen(crop))]
}
