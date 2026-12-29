import type { CropRole } from '../items/types'

/** What players read a kind of crop as, and the paper slip it is written on (css colours). */
export interface CropRoleLook {
  name: string
  fill: string
  light: string
  rim: string
}

/** Quick crops too: réis and XP alike, with the time told beside the slip. */
const BALANCED: CropRoleLook = { name: 'Equilibrada', fill: '#9fc6e0', light: '#c4e0f2', rim: '#35607f' }

/**
 * One name and one colour for the game and the wiki alike (Lucas 2026-12-28): never word or colour a kind elsewhere.
 * None is green or amber-orange like the reputation tags (`PERK_TAG`), which hang beside it on a receipt.
 */
export const CROP_ROLE_LOOK: Readonly<Record<CropRole, CropRoleLook>> = {
  steady: BALANCED,
  fast: BALANCED,
  reis: { name: 'Mais réis', fill: '#f0cf7a', light: '#ffe6a3', rim: '#8a5a1c' },
  xp: { name: 'Mais XP', fill: '#d3b0e6', light: '#e8cff5', rim: '#6a3f85' },
}
