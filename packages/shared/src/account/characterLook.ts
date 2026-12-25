/**
 * The player's look: a base body, its skin tone and the wear items on it (atelier paperdoll ids: art/characters,
 * art/wear). Stored on the player document and drawn by the client's paperdoll.
 */

export const CHARACTER_BODIES = ['homem', 'mulher'] as const
export type CharacterBody = (typeof CHARACTER_BODIES)[number]

/** Skin tones beyond the base one (the base tone is `tone` left out), as atelier names the body variants. */
export const CHARACTER_TONES = ['clara', 'morena', 'escura', 'retinta'] as const
export type CharacterTone = (typeof CHARACTER_TONES)[number]

export interface WearChoice {
  /** An atelier wear item id, such as "camisa". */
  item: string
  /** A colour variant of the item, such as "azul"; left out for the item's own colours. */
  variant?: string
}

export interface CharacterLook {
  body: CharacterBody
  tone?: CharacterTone
  wearing: readonly WearChoice[]
}

/** The places a new character's wear goes, in the order the creation screen lists them. */
export const WEAR_SLOTS = ['cabelo', 'barba', 'oculos', 'camisa', 'calca', 'botas', 'chapeu'] as const
export type WearSlot = (typeof WEAR_SLOTS)[number]

export interface StarterWearSlot {
  slot: WearSlot
  /** The items on offer for each body (hair styles and garments), its default first; an empty list: not offered to that body. */
  itemsByBody: Record<CharacterBody, readonly string[]>
  /** The colours on offer, the same for every item of the slot. Which variant an item wears for one: `variantOf`. */
  colours: readonly string[]
  /** An optional slot may be left empty (no hat). */
  optional: boolean
  /**
   * A slot that may be left bare although a new look wears it (hair: a bald head, Lucas 2026-12-10). Its colour row
   * stays (the beard takes its colour), the choice of no item is a style of its own (BALD_STYLE).
   */
  mayBeBare?: boolean
  /**
   * The slot wears the colour picked for another slot (the beard the hair's), never picked on its own.
   */
  colourOf?: WearSlot
}

/** The hair styles a new character may pick (Lucas 2026-12-10: several per body), any body may wear any. */
const HAIR_STYLES = [
  'cabelo-curto',
  'cabelo-raspado',
  'cabelo-topete',
  'cabelo-moicano',
  'cabelo-longo',
  'cabelo-coque',
  'cabelo-chanel',
  'cabelo-militar',
  'cabelo-maria-chiquinha',
  'cabelo-repartido',
  'cabelo-espetado',
  'cabelo-surfista',
  'cabelo-mullet',
  'cabelo-cachos',
  'cabelo-black-power',
  'cabelo-dreads',
  'cabelo-trancas',
  'cabelo-rabo-de-cavalo',
] as const
/** The hair "style" of a bald head: no hair item worn (Lucas 2026-12-10). */
export const BALD_STYLE = 'careca'
/** The same styles with a body's usual one first. */
const hairFirst = (style: (typeof HAIR_STYLES)[number]) => [style, ...HAIR_STYLES.filter((other) => other !== style)]

/** One simple pair to start with: the others are to be unlocked in the wardrobe (Lucas 2026-12-23). */
const GLASSES = ['oculos-grau'] as const
const HATS = ['chapeu', 'chapeu-pescador', 'bone', 'boina', 'lenco'] as const
const SHIRTS = ['camisa', 'camisa-botoes', 'camisa-xadrez', 'camisa-listrada'] as const
/** Worn over the trousers' place too: a look with one wears nothing there. */
const DRESSES: readonly string[] = ['vestido']

/** The colour of what is offered in its own colours only, and of the hair as it is drawn. */
export const BASE_COLOUR = 'base'
const HAIR_COLOURS = [BASE_COLOUR, 'loiro', 'ruivo', 'grisalho', 'preto', 'castanho-claro', 'branco'] as const

/** The colours of every garment, boot and hat, so a whole outfit can be of one colour (Lucas 2026-12-24). */
export const CLOTHES_COLOURS = [
  'vermelho',
  'laranja',
  'amarelo',
  'creme',
  'branca',
  'rosa',
  'lilas',
  'roxo',
  'azul',
  'jeans',
  'verde',
  'verde-escuro',
  'caqui',
  'couro',
  'marrom',
  'preto',
] as const
export type ClothesColour = (typeof CLOTHES_COLOURS)[number]

/** The colour each item is drawn in: it wears no variant for it, and starts in it. A straw hat's colour is its ribbon's. */
const OWN_COLOUR: Readonly<Record<string, ClothesColour>> = {
  camisa: 'vermelho',
  'camisa-botoes': 'vermelho',
  'camisa-xadrez': 'vermelho',
  'camisa-listrada': 'vermelho',
  'blusa-alca': 'vermelho',
  'blusa-bufante': 'azul',
  vestido: 'vermelho',
  calca: 'jeans',
  shorts: 'caqui',
  saia: 'jeans',
  'saia-longa': 'verde-escuro',
  botas: 'marrom',
  chapeu: 'marrom',
  'chapeu-pescador': 'caqui',
  bone: 'azul',
  boina: 'marrom',
  lenco: 'vermelho',
}

/** Items whose variant for a colour has another name (the beard's own "grisalho" is Tio Cedinho's white). */
const VARIANT_NAME: Readonly<Record<string, Readonly<Record<string, string>>>> = {
  botas: { couro: 'claras' },
  barba: { grisalho: 'cinza' },
  'barba-longa': { grisalho: 'cinza' },
  bigode: { grisalho: 'cinza' },
  cavanhaque: { grisalho: 'cinza' },
}

/** Whether what is worn in the other places leaves nothing to wear in `slot` (the trousers under a dress). */
export const isCovered = (slot: WearSlot, worn: readonly string[]): boolean =>
  slot === 'calca' && worn.some((item) => DRESSES.includes(item))

/** The colour an item is drawn in. */
export const ownColourOf = (item: string): string => OWN_COLOUR[item] ?? BASE_COLOUR

/** The variant `item` wears to be of `colour`; undefined for its own. */
export const variantOf = (item: string, colour: string): string | undefined =>
  colour === ownColourOf(item) ? undefined : (VARIANT_NAME[item]?.[colour] ?? colour)

/** The colour of a worn item among those its slot offers; undefined when it is not one of them. */
export const colourOfWorn = (slot: StarterWearSlot, worn: WearChoice): string | undefined =>
  slot.colours.find((colour) => variantOf(worn.item, colour) === worn.variant)

/** What a new player can pick when making the character. Later wear is earned or bought in the game. */
export const STARTER_WEAR: readonly StarterWearSlot[] = [
  {
    slot: 'cabelo',
    itemsByBody: { homem: hairFirst('cabelo-curto'), mulher: hairFirst('cabelo-longo') },
    colours: HAIR_COLOURS,
    optional: false,
    mayBeBare: true,
  },
  {
    slot: 'barba',
    itemsByBody: { homem: ['barba', 'barba-longa', 'bigode', 'cavanhaque'], mulher: [] },
    colours: HAIR_COLOURS,
    optional: true,
    colourOf: 'cabelo',
  },
  {
    slot: 'oculos',
    itemsByBody: { homem: GLASSES, mulher: GLASSES },
    colours: [BASE_COLOUR],
    optional: true,
  },
  {
    slot: 'camisa',
    itemsByBody: { homem: SHIRTS, mulher: [...SHIRTS, 'blusa-alca', 'blusa-bufante', ...DRESSES] },
    colours: CLOTHES_COLOURS,
    optional: false,
  },
  {
    slot: 'calca',
    itemsByBody: { homem: ['calca', 'shorts'], mulher: ['calca', 'shorts', 'saia', 'saia-longa'] },
    colours: CLOTHES_COLOURS,
    optional: false,
  },
  {
    slot: 'botas',
    itemsByBody: { homem: ['botas'], mulher: ['botas'] },
    colours: CLOTHES_COLOURS,
    optional: false,
  },
  {
    slot: 'chapeu',
    itemsByBody: { homem: HATS, mulher: HATS },
    colours: CLOTHES_COLOURS,
    optional: true,
  },
]

/** Hard cap on wear items in a stored look, so a forged request cannot bloat the player document. */
export const MAX_WEAR_ITEMS = 12
const MAX_ID_LENGTH = 32

export function isCharacterBody(value: unknown): value is CharacterBody {
  return typeof value === 'string' && (CHARACTER_BODIES as readonly string[]).includes(value)
}

export function isCharacterTone(value: unknown): value is CharacterTone {
  return typeof value === 'string' && (CHARACTER_TONES as readonly string[]).includes(value)
}

function isShortId(value: unknown): value is string {
  return typeof value === 'string' && value.length > 0 && value.length <= MAX_ID_LENGTH
}

function isWearChoice(value: unknown): value is WearChoice {
  if (typeof value !== 'object' || value === null) return false
  const choice = value as Record<string, unknown>
  return isShortId(choice.item) && (choice.variant === undefined || isShortId(choice.variant))
}

/** The shape of a stored look (any wear items): for reading a player document. */
export function isCharacterLook(value: unknown): value is CharacterLook {
  if (typeof value !== 'object' || value === null) return false
  const look = value as Record<string, unknown>
  return (
    isCharacterBody(look.body) &&
    (look.tone === undefined || isCharacterTone(look.tone)) &&
    Array.isArray(look.wearing) &&
    look.wearing.length <= MAX_WEAR_ITEMS &&
    look.wearing.every(isWearChoice)
  )
}

/**
 * A look a new player may create: every non-optional starter slot worn once in an offered colour, none under a
 * dress, and nothing else. The server checks it on character creation.
 */
export function isStarterLook(value: unknown): value is CharacterLook {
  if (!isCharacterLook(value)) return false
  const remaining = [...value.wearing]
  const colours = new Map<WearSlot, string>()
  const worn = value.wearing.map((choice) => choice.item)
  for (const slot of STARTER_WEAR) {
    if (isCovered(slot.slot, worn)) continue
    const items = slot.itemsByBody[value.body]
    const index = remaining.findIndex((choice) => items.includes(choice.item))
    if (index < 0) {
      if (slot.optional || slot.mayBeBare || items.length === 0) continue
      return false
    }
    const [choice] = remaining.splice(index, 1)
    const colour = choice && colourOfWorn(slot, choice)
    if (colour === undefined) return false
    // it takes the colour of the other slot when that one is worn (a beard on a bald head picks its own)
    const ownerColour = slot.colourOf && colours.get(slot.colourOf)
    if (ownerColour !== undefined && colour !== ownerColour) return false
    colours.set(slot.slot, colour)
  }
  return remaining.length === 0
}

/** The look a new character starts with before the player changes anything: every slot's first item in its own colours. */
export function defaultStarterLook(body: CharacterBody): CharacterLook {
  const wearing: WearChoice[] = []
  for (const slot of STARTER_WEAR) {
    const item = slot.itemsByBody[body][0]
    if (slot.optional || item === undefined) continue
    wearing.push({ item })
  }
  return { body, wearing }
}
