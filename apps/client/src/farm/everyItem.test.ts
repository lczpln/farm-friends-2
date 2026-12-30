import {
  BAITS,
  baitItemId,
  CATCH_PRIZES,
  CHAMPIONSHIP_TROPHY,
  catalogueItems,
  DECORATION,
  FORGE_CRAFTS,
  itemInfo,
  itemName,
} from '@ff2/shared'
import { expect, it } from 'vitest'
import icons from '../../public/assets/atelier/icones/icones.json'
import { ICON_OF_ITEM } from '../constants/ui'

/** What comes from outside the catalogue's own tables: by mail, with a fish, from a shop. A new source joins this list. */
const GIVEN = [
  ...FORGE_CRAFTS.map(({ itemId }) => itemId),
  ...FORGE_CRAFTS.flatMap(({ materials }) => materials.map(({ itemId }) => itemId)),
  ...CATCH_PRIZES.map(({ itemId }) => itemId),
  CHAMPIONSHIP_TROPHY,
  ...BAITS.filter(({ price }) => price > 0).map(baitItemId),
  ...DECORATION.map(({ id }) => id),
]

it('has everything a player can get in the one catalogue of items', () => {
  expect(GIVEN.filter((id) => !itemInfo(id))).toEqual([])
  expect(itemName('porteira-lampiao')).toBe('Lampião de cristal')
})

it('has a picture for every item of the catalogue', () => {
  const drawn = new Set(icons.icons.map(({ id }) => id))
  const missing = catalogueItems().filter(({ id }) => !drawn.has(ICON_OF_ITEM[id] ?? id))
  expect(missing.map(({ id }) => id)).toEqual([])
})
