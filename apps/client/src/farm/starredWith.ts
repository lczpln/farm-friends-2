import { QUALITY_NAMES } from '@ff2/shared'

/** The ingredients said "boa", "ótima", "perfeita". */
const FEMININE: ReadonlySet<string> = new Set([
  'abobora',
  'abobrinha',
  'alface',
  'araruta',
  'aveia',
  'batata',
  'batata-doce',
  'berinjela',
  'beterraba',
  'cebola',
  'cebolinha',
  'cenoura',
  'cevada',
  'couve',
  'couve-flor',
  'curcuma',
  'ervilha-seca',
  'ervilha-torta',
  'fruta-jabuticaba',
  'fruta-laranja',
  'fruta-manga',
  'fruta-uva',
  'hortela',
  'lentilha',
  'linhaca',
  'mandioca',
  'melancia',
  'mostarda',
  'ora-pro-nobis',
  'peixe-matrinxa',
  'peixe-tilapia',
  'peixe-truta',
  'pimenta',
  'quinoa',
  'rucula',
  'salsa',
  'soja',
  'taioba',
  'vagem',
])
const FEMININE_QUALITIES = ['', 'boa', 'ótima', 'perfeita']

/** Under the plank's label: an ingredient with stars is named on the final tap, before anything leaves the Bolsa. */
export function starredWith(ingredient: { itemId: string; name: string }, quality: number): string | undefined {
  if (!quality) return undefined
  const adjective = FEMININE.has(ingredient.itemId)
    ? FEMININE_QUALITIES[quality]
    : QUALITY_NAMES[quality]!.toLowerCase()
  return `com ${ingredient.name.toLowerCase()} ${adjective}`
}
