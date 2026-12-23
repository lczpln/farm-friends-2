import { GATE_TAG } from '../constants/trail'

/** Keep whole words where possible, reserving room for the dots on a shortened gate tag. */
export function shortName(name: string): string {
  if (name.length <= GATE_TAG.maxChars) return name
  const dots = '...'
  const limit = GATE_TAG.maxChars - dots.length
  const space = name.lastIndexOf(' ', limit)
  return name.slice(0, space > 0 ? space : limit).trimEnd() + dots
}

/** "Fazenda" says nothing on a gate: a name too long drops it before losing its own words, unless "da/do/de" follows. */
const DROPPED_FIRST_WORD = /^fazenda (?!d[aeo]s? )/i

/** The farm's name on its plaque: "Fazenda Boa Esperança" reads "Boa Esperança", not "Fazenda Boa...". */
export function shortFarmName(name: string): string {
  return name.length <= GATE_TAG.maxChars ? name : shortName(name.replace(DROPPED_FIRST_WORD, ''))
}
