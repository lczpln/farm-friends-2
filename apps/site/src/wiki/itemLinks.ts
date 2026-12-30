/**
 * Every thing the wiki names in a table or a chip leads to the place that tells about it: "3 barras de cobre" to the
 * bar's row. A view marks what it names with `ITEM_ATTR` and gives the thing's own row the id `itemId(key)`; here the
 * marks whose thing has a row become links.
 */
import { SECTION } from './constants'
import { el } from './dom'

export const ITEM_ATTR = 'data-coisa'
const ITEM_LINK_CLASS = 'wk-coisa'

/** The id of the one place that tells about a thing. */
export const itemId = (key: string): string => `item-${key}`

/** Work Tio Cedinho does: several steps share one picture, so each goes by its own name. */
export const jobKey = (id: string, step?: number): string => ['obra', id, step].filter(Boolean).join('-')

/** Any common fish, as a recipe asks for it: no fish in particular. */
export const COMMON_FISH_KEY = 'peixe-comum'

/** Each group of things that can have stars, by the place with their prices. */
export const PRICED_GROUP = {
  crops: 'culturas',
  fish: COMMON_FISH_KEY,
  dishes: 'pratos',
  fruits: 'frutas',
  animalProducts: 'ovo-leite-queijo',
} as const

/** Subheadings other sections link to directly, scrolling straight to that block with a highlight. */
export const ANCHOR = {
  notifications: 'notificacoes',
  workAreas: 'ferramentas-area',
  repairPrices: 'consertos',
  builds: 'construcoes',
  machines: 'maquinas',
  farmPace: 'o-que-nasce',
  rares: 'enfeites-raros',
  clinic: 'clinica-wilso',
  stall: 'banca-porteira',
  hill: 'morro-de-todos',
  reputation: 'reputacao',
  luck: 'pozinho-sorte',
  spout: 'bica',
  rods: 'varas',
  championship: 'campeonato-pesca',
} as const

/** Things told about under another name: flour where it is ground. */
const TOLD_AS: Readonly<Record<string, string>> = { fuba: jobKey('monjolo', 1) }

/** Things that have a whole subject. */
const SUBJECT_OF: Readonly<Record<string, string>> = {
  [PRICED_GROUP.crops]: SECTION.crops,
  'desbloqueio-mina': SECTION.mine,
  'mao-pegar': SECTION.theft,
  energia: SECTION.xp,
}

const SEED = /^semente-/
const TOOL_METAL = /^(ferramenta-(?:regador|enxada|machado|picareta))-\w+$/

/** The page ids where a thing may be told about, best first: a seed is in its crop's card, a forged tool in its tool's. */
export function placesOf(key: string): string[] {
  const told = TOLD_AS[key] ?? key.replace(SEED, '').replace(TOOL_METAL, '$1')
  return [SUBJECT_OF[key], itemId(key), itemId(told)].filter((id) => id !== undefined)
}

/** Turns what the views marked into links, once every section is built. */
export function linkItems(sections: readonly HTMLElement[]): void {
  const places = new Map(
    sections.flatMap((section) => [section, ...section.querySelectorAll('[id]')]).map((place) => [place.id, place]),
  )
  for (const section of sections) {
    for (const mark of section.querySelectorAll(`[${ITEM_ATTR}]`)) {
      const id = placesOf(mark.getAttribute(ITEM_ATTR)!).find((place) => places.has(place))
      if (!id || places.get(id)!.contains(mark)) continue
      const link = el('a', { href: `#${id}` })
      for (const { name, value } of mark.attributes) link.setAttribute(name, value)
      link.classList.add(ITEM_LINK_CLASS)
      link.append(...mark.childNodes)
      mark.replaceWith(link)
    }
  }
}
