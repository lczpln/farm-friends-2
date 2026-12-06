import { buySeed, CROPS, ITEM_KIND, itemInfo, shipItem, shippingValue, unshipItem, type ItemStack } from '@ff2/shared'
import { SOUND } from '../constants/audio'
import { COIN_ICON, HUD_TEXT } from '../constants/ui'
import type { PlayerStore } from '../state/PlayerStore'
import type { BagEntry, BagView } from '../ui/BagPanel'

/** Plays a sound by its id (GameAudio). */
type PlaySound = (id: string) => void

/** Bag order: seeds first, then harvests, each in ladder order, better quality first. */
const LADDER_ORDER = new Map<string, number>(
  CROPS.flatMap((c, i) => [
    [c.seedId, i],
    [c.id, CROPS.length + i],
  ]),
)
const QUALITY_ORDER_STEP = 10
const orderOf = (stack: ItemStack) =>
  (LADDER_ORDER.get(stack.itemId) ?? Number.MAX_SAFE_INTEGER) * QUALITY_ORDER_STEP - stack.quality

const stackEntry = (stack: ItemStack): BagEntry => ({
  ...stack,
  label: `${stack.qty}${HUD_TEXT.star.repeat(stack.quality)}`,
})
const stackEntries = (stacks: readonly ItemStack[]): BagEntry[] =>
  [...stacks].sort((a, b) => orderOf(a) - orderOf(b)).map(stackEntry)
const isSellable = (stack: ItemStack) => itemInfo(stack.itemId)?.kind === ITEM_KIND.crop

/** Every view of the bag panel on the farm: the Bolsa's tabs and the shipping box's. */
export interface FarmBagViews {
  /** Bolsa button: the bag, then the provisional seed tab. */
  bag: readonly BagView[]
  /** Shipping box: what can go in, then what is in it (tap to take back). */
  shipping: readonly BagView[]
}

/**
 * The views the bag panel shows on the farm, as rules on the player doc. Buying seeds here is PROVISIONAL
 * (Lucas, 2026-12-06): a seed tab in the bag until the village shop exists.
 */
export function createFarmBagViews(store: PlayerStore, play: PlaySound): FarmBagViews {
  const doc = store.doc
  const done = (refusal: string | null, sound: string) => {
    if (refusal) {
      play(SOUND.denied)
      return
    }
    play(sound)
    store.changed()
  }

  const bag: BagView = {
    title: () => HUD_TEXT.bag,
    emptyTitle: HUD_TEXT.emptyBag,
    entries: () => stackEntries(doc.inventory),
  }
  const seeds: BagView = {
    title: () => HUD_TEXT.seeds,
    emptyTitle: HUD_TEXT.seeds,
    entries: () =>
      CROPS.filter((crop) => crop.unlockLevel <= doc.progress.level).map((crop) => ({
        itemId: crop.seedId,
        quality: 0,
        qty: 0,
        label: String(crop.seedPrice),
      })),
    onTap: (entry) => done(buySeed(doc, entry.itemId, 1), SOUND.buy),
  }
  const toShip: BagView = {
    title: () => `${HUD_TEXT.shipping} ${shippingValue(doc)}`,
    titleIcon: COIN_ICON,
    emptyTitle: HUD_TEXT.shippingEmpty,
    entries: () => stackEntries(doc.inventory.filter(isSellable)),
    onTap: (entry) => done(shipItem(doc, entry.itemId, entry.qty, entry.quality, store.now()), SOUND.itemIn),
  }
  const inBox: BagView = {
    title: () => HUD_TEXT.inBox,
    emptyTitle: HUD_TEXT.inBox,
    entries: () => stackEntries(doc.shipping.items),
    onTap: (entry) => done(unshipItem(doc, entry.itemId, entry.qty, entry.quality, store.now()), SOUND.itemIn),
  }
  return { bag: [bag, seeds], shipping: [toShip, inBox] }
}
