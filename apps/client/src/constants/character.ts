/**
 * The player's character: atelier's paperdoll (a bare base body plus clothes as layers, all on the same frames).
 * Texture keys follow atelier's export: personagem_<body>[_<tone>]__<item>[_<variant>], with `corpo` the body
 * itself and `camadas` the json that orders the layers.
 */
export const CHARACTER_KEY_PREFIX = 'personagem_'
export const CHARACTER_ITEM_SEPARATOR = '__'
export const CHARACTER_BODY_ITEM = 'corpo'
export const CHARACTER_LAYERS_ITEM = 'camadas'
/** A look baked into one texture (body and clothes stamped together) is kept under this prefix + its layers. */
export const BAKED_CHARACTER_PREFIX = 'paperdoll:'

/** Base bodies and skin tones atelier exports (art/characters/*.json); no tone is the default skin. */
export const CHARACTER_BODY = { man: 'homem', woman: 'mulher' } as const
export type CharacterBody = (typeof CHARACTER_BODY)[keyof typeof CHARACTER_BODY]
export const SKIN_TONE = { morena: 'morena', escura: 'escura' } as const
export type SkinTone = (typeof SKIN_TONE)[keyof typeof SKIN_TONE]

/** Animation cycles in the sheets; a cycle's tag is `<cycle>-<facing>` (idle-down, walk-up-left...). */
export const CHARACTER_CYCLE = { idle: 'idle', walk: 'walk' } as const
export type CharacterCycle = (typeof CHARACTER_CYCLE)[keyof typeof CHARACTER_CYCLE]

/** One piece of clothing worn: an item of the wardrobe (art/wear/<item>.json) and its colour variant, if any. */
export interface WornItem {
  item: string
  variant?: string
}

/** How a character looks: body, skin and what they wear. Layer order comes from atelier, not from this list. */
export interface CharacterLook {
  body: CharacterBody
  tone?: SkinTone
  wearing: readonly WornItem[]
}

/** The farmer the player starts as, until the character creator exists (M3 with accounts). */
export const DEFAULT_LOOK: CharacterLook = {
  body: CHARACTER_BODY.man,
  wearing: [
    { item: 'botas' },
    { item: 'calca', variant: 'caqui' },
    { item: 'camisa', variant: 'azul' },
    { item: 'cabelo-curto' },
    { item: 'chapeu' },
  ],
}
