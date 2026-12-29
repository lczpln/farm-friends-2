import { readFileSync } from 'node:fs'
import { INVENTORY, itemInfo, OVEN, QUALITY_TIERS, STOVE } from '@ff2/shared'
import { describe, expect, it } from 'vitest'
import { COOKING_TEXT } from '../../constants/cooking'
import { starredWith } from '../../farm/starredWith'
import { MATERIAL_COST, NAME_WIDTH, PLANK_ROOM, RECEIPT_ROW, RECIPE } from './receiptFit'

/** How wide a font of the export writes a text; a letter it lacks fails, as on screen it is a hole. */
function widthIn(font: 'rotulo' | 'nome' | 'placa' | 'hud') {
  const file = new URL(`../../../public/assets/atelier/fontes/${font}.json`, import.meta.url)
  const { chars } = JSON.parse(readFileSync(file, 'utf8')) as { chars: Record<string, { xadvance: number }> }
  return (text: string) => [...text].reduce((sum, letter) => sum + chars[letter]!.xadvance, 0)
}
const labelWidth = widthIn('rotulo')
const smallWidth = widthIn('nome')
const plaqueWidth = widthIn('placa')
const hudWidth = widthIn('hud')

const nameOf = (itemId: string) => itemInfo(itemId)?.name ?? COOKING_TEXT.commonFish

describe('what a recipe says on the receipt', () => {
  it.each([...OVEN.recipes, ...STOVE.recipes])('has room for $name and its ingredients', ({ name, ingredients }) => {
    expect(labelWidth(name)).toBeLessThanOrEqual(NAME_WIDTH)
    for (const { itemId, units } of ingredients) {
      const count = labelWidth(`${INVENTORY.stackMax}/${units}`)
      const room = RECIPE.right - RECIPE.left - count - RECIPE.countGap - RECEIPT_ROW.icon - RECEIPT_ROW.gap
      const words = nameOf(itemId)
      // The longest ones stand in the small capitals, their letters 1 px closer.
      expect(smallWidth(words.toUpperCase()) - (words.length - 1), words).toBeLessThanOrEqual(room)
    }
  })

  it('has room on the plank for the best ingredient, before the lenha', () => {
    const { before, after, icon, gap } = MATERIAL_COST
    const room = PLANK_ROOM - before - hudWidth('·') - after - icon - gap - hudWidth('1')
    for (const { itemId } of [...OVEN.recipes, ...STOVE.recipes].flatMap(({ ingredients }) => [...ingredients])) {
      const note = starredWith({ itemId, name: nameOf(itemId) }, QUALITY_TIERS - 1)!
      expect(plaqueWidth(note.toUpperCase()) - (note.length - 1), note).toBeLessThanOrEqual(room)
    }
  })
})
