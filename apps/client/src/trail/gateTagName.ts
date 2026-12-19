import { GATE_TAG } from '../constants/trail'

/** Keep whole words where possible, reserving room for the dots on a shortened gate tag. */
export function shortName(name: string): string {
  if (name.length <= GATE_TAG.maxChars) return name
  const dots = '...'
  const limit = GATE_TAG.maxChars - dots.length
  const space = name.lastIndexOf(' ', limit)
  return name.slice(0, space > 0 ? space : limit).trimEnd() + dots
}
