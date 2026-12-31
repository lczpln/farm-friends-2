import { LANTERN_REIS, RARE_ID, type RareId } from '../constants/rares'
import { mayHaveAnother } from '../decoration/rares'
import { countOf, removeItem } from '../inventory/inventory'
import { BAR_ITEM_ID } from '../items/bars'
import { parcelDay } from '../mail/parcelDay'
import { ORE_ITEM_ID } from '../mine/ores'
import type { EpochMs, PlayerDoc } from '../player/PlayerDoc'
import { FORGE_REFUSAL, type ForgeRefusal } from './forge'
import { forgePlaceRefusal, type SmeltPlace } from './smelt'

/** Something Dona Cida makes to order besides the tools: it comes in the mailbox like the rest of what she owes. */
export interface ForgeCraft {
  itemId: RareId
  level: number
  reis: number
  materials: readonly { itemId: string; qty: number }[]
}

/** The numbers were approved by Lucas 2026-12-29. */
export const FORGE_CRAFTS: readonly ForgeCraft[] = [
  {
    itemId: RARE_ID.lantern,
    level: 24,
    reis: LANTERN_REIS,
    materials: [
      { itemId: ORE_ITEM_ID.amethyst, qty: 5 },
      { itemId: BAR_ITEM_ID.silver, qty: 2 },
    ],
  },
]

export function forgeCraftOf(itemId: unknown): ForgeCraft | undefined {
  return FORGE_CRAFTS.find((craft) => craft.itemId === itemId)
}

/** The first material the player is short of, for what the plank says. */
export function craftShortOf(doc: PlayerDoc, { materials }: ForgeCraft): string | undefined {
  return materials.find(({ itemId, qty }) => countOf(doc.inventory, itemId) < qty)?.itemId
}

/** What keeps the player from ordering it, wherever they stand. */
export function craftBlock(doc: PlayerDoc, craft: ForgeCraft): ForgeRefusal | null {
  if (!mayHaveAnother(doc, craft.itemId)) return FORGE_REFUSAL.maxed
  if (doc.progress.level < craft.level) return FORGE_REFUSAL.level
  if (doc.wallet.reis < craft.reis) return FORGE_REFUSAL.notEnoughReis
  return craftShortOf(doc, craft) ? FORGE_REFUSAL.notEnoughMaterial : null
}

/** Pays for one now, at her anvil by day or on the board at her door; it comes at the next 05:00 (`deliverParcels`). */
export function orderCraft(doc: PlayerDoc, craft: ForgeCraft, now: EpochMs, place: SmeltPlace): ForgeRefusal | null {
  const refusal = forgePlaceRefusal(place, now) ?? craftBlock(doc, craft)
  if (refusal) return refusal
  doc.wallet.reis -= craft.reis
  for (const { itemId, qty } of craft.materials) removeItem(doc.inventory, itemId, qty)
  doc.forge.crafts.push({ itemId: craft.itemId, qty: 1, day: parcelDay(now) })
  return null
}
