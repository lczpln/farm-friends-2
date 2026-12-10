import {
  CROPS,
  cropOfSeed,
  FARM_COMMAND,
  FISH,
  fishItemId,
  isSellableItem,
  itemInfo,
  priceAtQuality,
  shippingValue,
  type ItemStack,
  type PlayerDoc,
  type PlayerCommand,
} from '@ff2/shared'
import { SOUND } from '../constants/audio'
import { BAG_TAB_ICON, COIN_ICON, HUD_TEXT } from '../constants/ui'
import type { FarmSession } from './FarmSession'
import type { BagEntry, BagView } from '../ui/BagPanel'

/** Plays a sound by its id (GameAudio). */
type PlaySound = (id: string) => void

/** Bag order: seeds first, then harvests, each in ladder order, then fish in catalogue order; better quality first. */
const LADDER_ORDER = new Map<string, number>([
  ...CROPS.flatMap((c, i): [string, number][] => [
    [c.seedId, i],
    [c.id, CROPS.length + i],
  ]),
  ...FISH.map((f, i): [string, number] => [fishItemId(f), 2 * CROPS.length + i]),
])
const QUALITY_ORDER_STEP = 10
const orderOf = (stack: ItemStack) =>
  (LADDER_ORDER.get(stack.itemId) ?? Number.MAX_SAFE_INTEGER) * QUALITY_ORDER_STEP - stack.quality

const stackEntry = (stack: ItemStack): BagEntry => ({
  ...stack,
  label: String(stack.qty),
})
const stackEntries = (stacks: readonly ItemStack[]): BagEntry[] =>
  [...stacks].sort((a, b) => orderOf(a) - orderOf(b)).map(stackEntry)
const isSellable = (stack: ItemStack) => isSellableItem(stack.itemId)
/** What one unit of a stack sells for in the box, or nothing for what the box does not take. */
const sellPrice = (stack: ItemStack): number | undefined => {
  const info = itemInfo(stack.itemId)
  return info && isSellableItem(stack.itemId) ? priceAtQuality(info.sellPrice, stack.quality) : undefined
}

/** Every view of the bag panel on the farm: the Bolsa's tabs and the shipping box's. */
export interface FarmBagViews {
  /** Bolsa button: the bag, then the provisional seed tab. */
  bag: readonly BagView[]
  /** Shipping box: what can go in, then what is in it (tap to take back). */
  shipping: readonly BagView[]
}

/** The Bolsa tab: what the player carries (every map shows it; it only looks). */
export function createBagView(doc: PlayerDoc): BagView {
  return {
    tabIcon: BAG_TAB_ICON.bag,
    title: () => HUD_TEXT.bag,
    emptyTitle: HUD_TEXT.emptyBag,
    entries: () => stackEntries(doc.inventory),
    priceOf: sellPrice,
  }
}

/**
 * The views the bag panel shows on the farm, as rules on the player doc. Buying seeds here is PROVISIONAL
 * (Lucas, 2026-12-06): a seed tab in the bag until the village shop exists.
 */
export function createFarmBagViews(session: FarmSession, play: PlaySound): FarmBagViews {
  // The session keeps this doc object (an online answer rebuilds it in place), so views may hold it.
  const doc = session.store.doc
  const send = (command: PlayerCommand, sound: string) => {
    play(session.run(command).refusal ? SOUND.denied : sound)
  }
  const stack = (entry: ItemStack) => ({ itemId: entry.itemId, qty: entry.qty, quality: entry.quality })

  const bag = createBagView(doc)
  const seeds: BagView = {
    tabIcon: BAG_TAB_ICON.seeds,
    title: () => HUD_TEXT.seeds,
    emptyTitle: HUD_TEXT.seeds,
    entries: () =>
      CROPS.filter((crop) => crop.unlockLevel <= doc.progress.level).map((crop) => ({
        itemId: crop.seedId,
        quality: 0,
        qty: 0,
        label: String(crop.seedPrice),
      })),
    // The tab already says these are seeds: the footer names the crop, leaving room for the price.
    nameOf: (entry) => cropOfSeed(entry.itemId)?.name,
    priceOf: (entry) => cropOfSeed(entry.itemId)?.seedPrice,
    onTap: (entry) => send({ type: FARM_COMMAND.buySeed, seedId: entry.itemId, qty: 1 }, SOUND.buy),
  }
  const toShip: BagView = {
    tabIcon: BAG_TAB_ICON.toShip,
    title: () => HUD_TEXT.sell,
    emptyTitle: HUD_TEXT.shippingEmpty,
    emptyIcon: BAG_TAB_ICON.inBox,
    entries: () => stackEntries(doc.inventory.filter(isSellable)),
    priceOf: sellPrice,
    onTap: (entry) => send({ type: FARM_COMMAND.ship, ...stack(entry) }, SOUND.itemIn),
  }
  const inBox: BagView = {
    tabIcon: BAG_TAB_ICON.inBox,
    title: () => {
      const sum = shippingValue(doc)
      return sum > 0 ? `${HUD_TEXT.inBox} ${sum}` : HUD_TEXT.inBox
    },
    titleIcon: COIN_ICON,
    emptyTitle: HUD_TEXT.emptyBox,
    entries: () => stackEntries(doc.shipping.items),
    priceOf: sellPrice,
    onTap: (entry) => send({ type: FARM_COMMAND.unship, ...stack(entry) }, SOUND.itemIn),
  }
  return { bag: [bag, seeds], shipping: [toShip, inBox] }
}
