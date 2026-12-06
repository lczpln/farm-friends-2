/** Rules for the name a player gives their sítio. Both the creation screen and the server check them. */

export const FARM_NAME_MIN_LENGTH = 2
export const FARM_NAME_MAX_LENGTH = 24
/** Letters (accents included), digits, spaces, apostrophes and hyphens: "Sítio do Zé", "Recanto D'Água". */
const FARM_NAME_ALLOWED = /^[\p{L}\p{N}' -]+$/u
const RUNS_OF_SPACES = /\s+/g

export type FarmNameProblem = 'curto' | 'longo' | 'caracteres'

export type FarmNameCheck = { ok: true; name: string } | { ok: false; problem: FarmNameProblem }

/** Trims the name, collapses inner spaces and joins accents to their letters (NFC). */
export function normalizeFarmName(raw: string): string {
  return raw.normalize('NFC').replace(RUNS_OF_SPACES, ' ').trim()
}

/** Normalizes the name and says whether it can be used, and why not. Length counts characters, not bytes. */
export function validateFarmName(raw: string): FarmNameCheck {
  const name = normalizeFarmName(raw)
  const length = [...name].length
  if (length < FARM_NAME_MIN_LENGTH) return { ok: false, problem: 'curto' }
  if (length > FARM_NAME_MAX_LENGTH) return { ok: false, problem: 'longo' }
  if (!FARM_NAME_ALLOWED.test(name)) return { ok: false, problem: 'caracteres' }
  return { ok: true, name }
}
