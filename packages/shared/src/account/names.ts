/**
 * Rules shared by every name a player chooses (their character, their sítio). Both the screens and the server
 * check them, and the server keeps each kind of name unique by its `nameKey`.
 */

/** Letters (accents included), digits, spaces, apostrophes and hyphens: "Sítio do Zé", "Recanto D'Água". */
const NAME_ALLOWED = /^[\p{L}\p{N}' -]+$/u
const RUNS_OF_SPACES = /\s+/g
const COMBINING_MARKS = /\p{M}/gu

export type NameProblem = 'curto' | 'longo' | 'caracteres'

export type NameCheck = { ok: true; name: string } | { ok: false; problem: NameProblem }

export interface NameLimits {
  min: number
  max: number
}

/** Trims the name, collapses inner spaces and joins accents to their letters (NFC). */
export function normalizeName(raw: string): string {
  return raw.normalize('NFC').replace(RUNS_OF_SPACES, ' ').trim()
}

/** Normalizes the name and says whether it can be used, and why not. Length counts characters, not bytes. */
export function checkName(raw: string, limits: NameLimits): NameCheck {
  const name = normalizeName(raw)
  const length = [...name].length
  if (length < limits.min) return { ok: false, problem: 'curto' }
  if (length > limits.max) return { ok: false, problem: 'longo' }
  if (!NAME_ALLOWED.test(name)) return { ok: false, problem: 'caracteres' }
  return { ok: true, name }
}

/**
 * The key two names collide on: case and accents do not count, so "Sítio do Zé" and "SITIO DO ZE" are the same
 * name. The server stores it in a unique column.
 */
export function nameKey(name: string): string {
  return normalizeName(name).normalize('NFD').replace(COMBINING_MARKS, '').toLocaleLowerCase('pt-BR')
}
