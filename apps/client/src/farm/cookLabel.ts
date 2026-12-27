import { QUALITY_NAMES } from '@ff2/shared'

const FEMININE: ReadonlySet<string> = new Set([
  'batata',
  'batata-doce',
  'abobora',
  'cenoura',
  'peixe-tilapia',
  'peixe-truta',
])
const FEMININE_QUALITIES = ['', 'boa', 'ótima', 'perfeita']

/** The plank's words: an ingredient with stars is named on the final tap, before anything leaves the Bolsa. */
export function cookLabel(verb: string, ingredient: { itemId: string; name: string }, quality: number): string {
  if (!quality) return verb
  const adjective = FEMININE.has(ingredient.itemId)
    ? FEMININE_QUALITIES[quality]
    : QUALITY_NAMES[quality]!.toLowerCase()
  return `${verb} · ${ingredient.name.toLowerCase()} ${adjective}`
}
