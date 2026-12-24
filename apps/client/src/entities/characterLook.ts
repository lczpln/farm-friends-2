import {
  CHARACTER_BODY_ITEM,
  CHARACTER_ITEM_SEPARATOR,
  CHARACTER_KEY_PREFIX,
  CHARACTER_LAYERS_ITEM,
  type CharacterLook,
} from '../constants/character'

/** The part of atelier's `camadas.json` the game reads: the sprite's foot and the layer of each item, in every skin. */
export interface CharacterLayersInfo {
  frameArt: readonly [number, number]
  pivot: readonly [number, number]
  layers: readonly { item: string; layer: number }[]
}

/** The key of a character's sheet in a skin tone (none: its own): the bare body, or an item in its variant. */
export function characterKey(character: { body: string; tone?: string }, item: string, variant?: string): string {
  const { body, tone } = character
  return `${CHARACTER_KEY_PREFIX}${body}${tone ? `_${tone}` : ''}${CHARACTER_ITEM_SEPARATOR}${item}${variant ? `_${variant}` : ''}`
}

export const bodyKey = (look: CharacterLook) => characterKey(look, CHARACTER_BODY_ITEM)
/** The order of a body's layers, whatever its skin. */
export const layersInfoKey = ({ body }: CharacterLook) => characterKey({ body }, CHARACTER_LAYERS_ITEM)

/**
 * The sheets to draw, bottom first: the body, then each worn item by its atelier layer. Throws for an item the
 * body's wardrobe does not have, so a typo fails at once and not as an invisible layer.
 */
export function layerKeys(look: CharacterLook, info: CharacterLayersInfo): string[] {
  const layerOf = new Map(info.layers.map((entry) => [entry.item, entry.layer]))
  const worn = look.wearing.map((worn) => {
    const layer = layerOf.get(worn.item)
    if (layer === undefined) throw new Error(`"${worn.item}" is not in ${look.body}'s wardrobe`)
    return { layer, key: characterKey(look, worn.item, worn.variant) }
  })
  worn.sort((a, b) => a.layer - b.layer)
  return [bodyKey(look), ...worn.map((entry) => entry.key)]
}

/** The animation tag for a cycle and a facing, as atelier names them. */
export const cycleTag = (cycle: string, facing: string) => `${cycle}-${facing}`
