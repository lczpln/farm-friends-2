import type { CropRole } from '../items/types'

/** What players read a kind of crop as, and the paper slip it is written on (css colours). */
export interface CropRoleLook {
  name: string
  fill: string
  light: string
  rim: string
}

/**
 * One name and one colour for the game and the wiki alike (Lucas 2026-12-28): never word or colour a kind elsewhere.
 * None is green or amber-orange like the reputation tags (`PERK_TAG`), which hang beside it on a receipt.
 */
export const CROP_ROLE_LOOK: Readonly<Record<CropRole, CropRoleLook>> = {
  steady: { name: 'Equilibrada', fill: '#f0cf7a', light: '#ffe6a3', rim: '#8a5a1c' },
  fast: { name: 'Rápida', fill: '#ee9f78', light: '#fbc3a4', rim: '#8a3f24' },
  slow: { name: 'Demorada', fill: '#9fc6e0', light: '#c4e0f2', rim: '#35607f' },
  xp: { name: 'Mais XP', fill: '#d3b0e6', light: '#e8cff5', rim: '#6a3f85' },
}
