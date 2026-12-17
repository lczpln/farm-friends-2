import {
  CROPS,
  FARM_COMMAND,
  FARM_REFUSAL,
  FISH,
  fishItemId,
  isSellableItem,
  itemInfo,
  priceAtQuality,
  shippingValue,
  TREE_SEED,
  type ItemStack,
  type PlayerDoc,
  type PlayerCommand,
} from '@ff2/shared'
import { SOUND } from '../constants/audio'
import { BAG_TAB_ICON, COIN_ICON, HUD_TEXT } from '../constants/ui'
import type { FarmSession } from './FarmSession'
import type { BagEntry, BagView } from '../ui/BagPanel'
import { stackDeal, type Deal } from '../ui/bag/footerDeal'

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
export const stackEntries = (stacks: readonly ItemStack[]): BagEntry[] =>
  [...stacks].sort((a, b) => orderOf(a) - orderOf(b)).map(stackEntry)
export const isSellable = (stack: ItemStack) => isSellableItem(stack.itemId)
/** What one unit of a stack sells for in the box, or nothing for what the box does not take. */
const sellPrice = (stack: ItemStack): number | undefined => {
  const info = itemInfo(stack.itemId)
  return info && isSellableItem(stack.itemId) ? priceAtQuality(info.sellPrice, stack.quality) : undefined
}
/** The footer's deal for a stack: all of it at Danilo's price, or "not for sale" (seeds, tools). */
export const shippingDeal = (entry: BagEntry): Deal => stackDeal(entry.qty, sellPrice(entry))

/** Every view of the bag panel on the farm: the Bolsa's tab and the shipping box's. */
export interface FarmBagViews {
  /** Bolsa button: what the player carries. */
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
    dealOf: shippingDeal,
  }
}

/**
 * The views the bag panel shows on the farm, as rules on the player doc. On the farm the Bolsa also hands out what is
 * used on the ground: a second tap on the tree seed takes it into the hand to plant (#150).
 */
export function createFarmBagViews(
  session: FarmSession,
  play: PlaySound,
  holdTreeSeed: () => void,
  /** Taking back from the box did not fit in the Bolsa (#410). */
  bagFull: () => void,
): FarmBagViews {
  // The session keeps this doc object (an online answer rebuilds it in place), so views may hold it.
  const doc = session.store.doc
  const send = (command: PlayerCommand, sound: string) => {
    const { refusal } = session.run(command)
    play(refusal ? SOUND.denied : sound)
    if (refusal === FARM_REFUSAL.bagFull) bagFull()
  }
  const stack = (entry: ItemStack) => ({ itemId: entry.itemId, qty: entry.qty, quality: entry.quality })

  const bag: BagView = {
    ...createBagView(doc),
    selectToAct: true,
    onTap: (entry) => {
      if (entry.itemId === TREE_SEED.id && entry.quality === 0) holdTreeSeed()
    },
  }
  const toShip: BagView = {
    tabIcon: BAG_TAB_ICON.toShip,
    title: () => HUD_TEXT.sell,
    emptyTitle: HUD_TEXT.shippingEmpty,
    emptyIcon: BAG_TAB_ICON.inBox,
    entries: () => stackEntries(doc.inventory.filter(isSellable)),
    dealOf: shippingDeal,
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
    dealOf: shippingDeal,
    onTap: (entry) => send({ type: FARM_COMMAND.unship, ...stack(entry) }, SOUND.itemIn),
  }
  return { bag: [bag], shipping: [toShip, inBox] }
}
