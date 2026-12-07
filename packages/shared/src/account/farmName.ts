/** Rules for the name a player gives their sítio. Unique on the server (see nameKey). */
import { checkName, normalizeName, type NameCheck, type NameProblem } from './names'

export const FARM_NAME_MIN_LENGTH = 2
export const FARM_NAME_MAX_LENGTH = 24

export type FarmNameProblem = NameProblem
export type FarmNameCheck = NameCheck

/** Trims the name, collapses inner spaces and joins accents to their letters (NFC). */
export const normalizeFarmName = normalizeName

export function validateFarmName(raw: string): FarmNameCheck {
  return checkName(raw, { min: FARM_NAME_MIN_LENGTH, max: FARM_NAME_MAX_LENGTH })
}
