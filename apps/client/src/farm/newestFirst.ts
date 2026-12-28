import type { CropSheet } from '@ff2/shared'

/** Seeds as the shops show them: the one just unlocked first; inside a Nível they keep the crops' own order. */
export function newestFirst(crops: readonly CropSheet[]): CropSheet[] {
  return [...crops].sort((a, b) => b.unlockLevel - a.unlockLevel)
}
