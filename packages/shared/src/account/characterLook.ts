/**
 * The player's look: a base body, its skin tone and the wear items on it (atelier paperdoll ids: art/characters,
 * art/wear). Stored on the player document and drawn by the client's paperdoll.
 */

export const CHARACTER_BODIES = ['homem', 'mulher'] as const
export type CharacterBody = (typeof CHARACTER_BODIES)[number]

/** Skin tones beyond the base one (the base tone is `tone` left out), as atelier names the body variants. */
export const CHARACTER_TONES = ['morena', 'escura'] as const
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
export const WEAR_SLOTS = ['cabelo', 'camisa', 'calca', 'botas', 'chapeu'] as const
export type WearSlot = (typeof WEAR_SLOTS)[number]

export interface StarterWearSlot {
  slot: WearSlot
  /** The item drawn for each body (hair is fitted per body). */
  itemByBody: Record<CharacterBody, string>
  /** The colour variants on offer; `undefined` is the item's own colours. */
  variants: readonly (string | undefined)[]
  /** An optional slot may be left empty (no hat). */
  optional: boolean
}

/** What a new player can pick when making the character. Later wear is earned or bought in the game. */
export const STARTER_WEAR: readonly StarterWearSlot[] = [
  {
    slot: 'cabelo',
    itemByBody: { homem: 'cabelo-curto', mulher: 'cabelo-longo' },
    variants: [undefined, 'loiro', 'ruivo', 'grisalho'],
    optional: false,
  },
  {
    slot: 'camisa',
    itemByBody: { homem: 'camisa', mulher: 'camisa' },
    variants: [undefined, 'azul', 'verde', 'creme'],
    optional: false,
  },
  {
    slot: 'calca',
    itemByBody: { homem: 'calca', mulher: 'calca' },
    variants: [undefined, 'marrom', 'caqui'],
    optional: false,
  },
  {
    slot: 'botas',
    itemByBody: { homem: 'botas', mulher: 'botas' },
    variants: [undefined, 'claras'],
    optional: false,
  },
  {
    slot: 'chapeu',
    itemByBody: { homem: 'chapeu', mulher: 'chapeu' },
    variants: [undefined],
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
 * A look a new player may create: every non-optional starter slot worn once with an offered variant, and nothing
 * else. The server checks it on character creation.
 */
export function isStarterLook(value: unknown): value is CharacterLook {
  if (!isCharacterLook(value)) return false
  const remaining = [...value.wearing]
  for (const slot of STARTER_WEAR) {
    const item = slot.itemByBody[value.body]
    const index = remaining.findIndex((choice) => choice.item === item)
    if (index < 0) {
      if (slot.optional) continue
      return false
    }
    const [choice] = remaining.splice(index, 1)
    if (!slot.variants.includes(choice?.variant)) return false
  }
  return remaining.length === 0
}

/** The look a new character starts with before the player changes anything: every slot in its first variant. */
export function defaultStarterLook(body: CharacterBody): CharacterLook {
  const wearing: WearChoice[] = []
  for (const slot of STARTER_WEAR) {
    if (slot.optional) continue
    const variant = slot.variants[0]
    const item = slot.itemByBody[body]
    wearing.push(variant === undefined ? { item } : { item, variant })
  }
  return { body, wearing }
}
