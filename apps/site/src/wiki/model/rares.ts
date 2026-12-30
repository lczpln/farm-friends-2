/** The rare gate decorations nobody sells: how each one comes to the player, from the modules that decide it. */
import {
  CATCH_PRIZES,
  decorationById,
  FORGE_CRAFTS,
  HORSESHOE_SWAP,
  itemInfo,
  NEST,
  RARE_ID,
  RARE_MOST,
  spotOf,
  VILLAGE_OPEN_MINUTE,
  type RareId,
} from '@ff2/shared'
import { hourOf, listed, number, reis } from '../format'
import { BUILDINGS, RARES } from '../guideTexts'

export interface RareRow {
  id: RareId
  name: string
  how: string
}

const material = ({ itemId, qty }: { itemId: string; qty: number }): string =>
  BUILDINGS.material(qty, number(qty), itemInfo(itemId)!.name)

/** Every way one comes, by the rare it brings. */
const ways: Partial<Record<string, string>> = {
  ...Object.fromEntries(
    CATCH_PRIZES.map(({ itemId, oneIn, spots }) => [
      itemId,
      RARES.fish(spots && spots.map((spot) => spotOf(spot).name), number(oneIn)),
    ]),
  ),
  ...Object.fromEntries(
    FORGE_CRAFTS.map(({ itemId, level, materials, reis: price }) => [
      itemId,
      RARES.craft(level, listed([...materials.map(material), reis(price)]), hourOf(VILLAGE_OPEN_MINUTE)),
    ]),
  ),
  [RARE_ID.horseshoe]: RARES.horseshoe(material(HORSESHOE_SWAP), HORSESHOE_SWAP.quality),
  [RARE_ID.nest]: RARES.nest(NEST.dawnHour, NEST.oneIn, RARE_MOST[RARE_ID.nest]),
}

export const rareRows = (): RareRow[] =>
  Object.values(RARE_ID).map((id) => ({ id, name: decorationById(id).name, how: ways[id]! }))

export const mostOfEach = RARE_MOST[RARE_ID.chime]
