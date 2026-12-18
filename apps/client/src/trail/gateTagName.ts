import { GATE_TAG } from '../constants/trail'

/** A farm name cut at a word to `GATE_TAG.maxChars` (the name font has no dots for an ellipsis). */
export function shortName(farm: string): string {
  if (farm.length <= GATE_TAG.maxChars) return farm
  const words = farm.split(' ')
  let cut = ''
  for (const word of words) {
    const next = cut ? `${cut} ${word}` : word
    if (next.length > GATE_TAG.maxChars) break
    cut = next
  }
  return cut || farm.slice(0, GATE_TAG.maxChars)
}
