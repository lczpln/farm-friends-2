import {
  CHARACTER_BODY_ITEM,
  CHARACTER_ITEM_SEPARATOR,
  CHARACTER_KEY_PREFIX,
  CHARACTER_LAYERS_ITEM,
  type CharacterLook,
} from '../constants/character'

/** The part of atelier's `camadas.json` the game reads: the sprite's foot and the layer of each item. */
export interface CharacterLayersInfo {
  frameArt: readonly [number, number]
  pivot: readonly [number, number]
  layers: readonly { item: string; layer: number }[]
}

/**
 * A look as the sheets name it: `body` may be another drawing of the same body (`homem-retrato`, the character
 * screen's bigger farmer), with the same wardrobe.
 */
export type SheetLook = Omit<CharacterLook, 'body'> & { body: string }

const sheetOf = (look: SheetLook) => `${CHARACTER_KEY_PREFIX}${look.body}${look.tone ? `_${look.tone}` : ''}`

/** The key of a sheet of this look: the bare body, the layer order, or a worn item in its variant. */
export function characterKey(look: SheetLook, item: string, variant?: string): string {
  return `${sheetOf(look)}${CHARACTER_ITEM_SEPARATOR}${item}${variant ? `_${variant}` : ''}`
}

export const bodyKey = (look: SheetLook) => characterKey(look, CHARACTER_BODY_ITEM)
export const layersInfoKey = (look: SheetLook) => characterKey(look, CHARACTER_LAYERS_ITEM)

/**
 * The sheets to draw, bottom first: the body, then each worn item by its atelier layer. Throws for an item the
 * body's wardrobe does not have, so a typo fails at once and not as an invisible layer.
 */
export function layerKeys(look: SheetLook, info: CharacterLayersInfo): string[] {
  const layerOf = new Map(info.layers.map((entry) => [entry.item, entry.layer]))
  const worn = look.wearing.map((worn) => {
    const layer = layerOf.get(worn.item)
    if (layer === undefined) throw new Error(`"${worn.item}" is not in ${look.body}'s wardrobe`)
    return { layer, key: characterKey(look, worn.item, worn.variant) }
  })
  worn.sort((a, b) => a.layer - b.layer)
  return [bodyKey(look), ...worn.map((entry) => entry.key)]
}

/**
 * The look without the worn items another drawing of its body lacks (a village NPC's apron is not in the character
 * screen's bigger wardrobe): for a portrait, where only the head matters.
 */
export function wornWithin<Look extends SheetLook>(look: Look, info: CharacterLayersInfo): Look {
  const known = new Set(info.layers.map((entry) => entry.item))
  return { ...look, wearing: look.wearing.filter((worn) => known.has(worn.item)) }
}

/** The animation tag for a cycle and a facing, as atelier names them. */
export const cycleTag = (cycle: string, facing: string) => `${cycle}-${facing}`
