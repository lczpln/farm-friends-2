import { ANA_SHOP } from '../constants/anaShop'
import { SALE_LOCK, SALE_LOCK_USE, type ReceiptRows } from '../constants/saleLock'
import { SHOP_TEXT } from '../constants/shop'
import {
  dishOf,
  isDish,
  mealBlock,
  satietyOf,
  type DishId,
  FISHING_SHOP,
  FORAGE_IDS,
  GIFT_REFUSAL,
  catalogueItems,
  equippedRodId,
  isBaitItem,
  isRodItem,
  fishingGearLocked,
  ITEM_KIND,
  decorationById,
  isDecorationId,
  FARM_COMMAND,
  FARM_REFUSAL,
  isSellableItem,
  canGoOnStall,
  spotBuyerOf,
  type SpotBuyer,
  itemInfo,
  itemName,
  priceAtQuality,
  treeForSapling,
  FRUIT_TREE_SPACING,
  isTreeSeedId,
  INVENTORY,
  pendingLoot,
  roomFor,
  cropOfSeed,
  type FenceItemId,
  type PlaceableId,
  canPlaceHere,
  isFenceItem,
  isPlaceableId,
  type ItemStack,
  type PlayerDoc,
  type PlayerCommand,
  HORSE_REFUSAL,
  HORSE_WHISTLE,
  type HorseRefusal,
} from '@ff2/shared'
import { decorationWords } from '../constants/decoration'
import { GIFT_REFUSAL_TEXT } from '../constants/gifts'
import { WHISTLE_TEXT } from '../constants/horses'
import { MEAL_TEXT } from '../constants/meals'
import { SOUND } from '../constants/audio'
import { BAG_TAB_ICON, HUD_TEXT } from '../constants/ui'
import type { FarmSession } from './FarmSession'
import type { BagAction, BagEntry, BagLine, BagView } from '../ui/BagPanel'
import { stackDeal, type Deal } from '../ui/bag/footerDeal'

/** Plays a sound by its id (GameAudio). */
type PlaySound = (id: string) => void

/** Keep catalogue order within each kind (notably the seed ladder), then the carpenter's family order. */
const items = catalogueItems()
const BAG_ORDER = new Map(
  Object.values(ITEM_KIND)
    .flatMap((kind) => items.filter((item) => item.kind === kind))
    .map(({ id }, index) => [id, index]),
)
const stackEntry = (stack: ItemStack): BagEntry => ({
  ...stack,
  label: String(stack.qty),
  badge: treeForSapling(stack.itemId)?.fruit,
})
export const stackEntries = (stacks: readonly ItemStack[]): BagEntry[] =>
  [...stacks]
    .sort(
      (a, b) =>
        (BAG_ORDER.get(a.itemId) ?? BAG_ORDER.size) - (BAG_ORDER.get(b.itemId) ?? BAG_ORDER.size) ||
        b.quality - a.quality,
    )
    .map(stackEntry)
const goodsBeforeLocked = (entries: BagEntry[]): BagEntry[] =>
  entries.sort((a, b) => Number(!!a.dimmed) - Number(!!b.dimmed))
/** The whole Bolsa where things are sold: what cannot be stays in view, faded, after what can (Lucas 2026-12-27). */
export function outgoingEntries(doc: PlayerDoc, lockOf: SaleLock = saleLock) {
  return goodsBeforeLocked(
    stackEntries(doc.inventory).map((entry) => (lockOf(doc, entry.itemId) ? { ...entry, dimmed: true } : entry)),
  )
}
/** The Bolsa as the gift tab shows it: what cannot be given stays in view, faded, after what can. */
export function giftEntries(doc: PlayerDoc) {
  return goodsBeforeLocked(
    stackEntries(doc.inventory).map((entry) => (giftLock(doc, entry.itemId) ? { ...entry, dimmed: true } : entry)),
  )
}
/** Why this item cannot be a gift, in the words the player reads, or nothing when it can. */
export function giftLock(doc: PlayerDoc, itemId: string) {
  if (treeForSapling(itemId)) return 'Plante na sua fazenda'
  if (itemId === HORSE_WHISTLE.itemId) return WHISTLE_TEXT.notAGift
  return isDecorationId(itemId) ? GIFT_REFUSAL_TEXT[GIFT_REFUSAL.decoration] : gearLock(doc, itemId)
}
export function gearLock(doc: PlayerDoc, itemId: string) {
  if (!fishingGearLocked(doc, itemId)) return
  if (isBaitItem(itemId)) return ANA_SHOP.hooked
  return itemInfo(itemId)?.sellPrice ? ANA_SHOP.hand : ANA_SHOP.tool
}
export function lockedAction(
  doc: PlayerDoc,
  itemId: string,
  lockOf: SaleLock = saleLock,
  notHere: string = SALE_LOCK.notHere,
) {
  if (!lockOf(doc, itemId)) return undefined
  // What sells elsewhere is not "Não se vende": only this buyer does not take it.
  return { disabled: true, locked: true, label: saleLock(doc, itemId) ? SALE_LOCK.label : notHere }
}
/** Why a buyer does not take an item, in the receipt's rows, or nothing when they do. */
export type SaleLock = (doc: PlayerDoc, itemId: string) => ReceiptRows | undefined
/** What a buyer in the village does not take: what nobody buys, and what is not of their trade. */
export const spotLock =
  (buyer: SpotBuyer): SaleLock =>
  (doc, itemId) => {
    const locked = saleLock(doc, itemId)
    if (locked) return locked
    const taker = spotBuyerOf(itemId)
    if (taker === buyer) return undefined
    return taker ? SALE_LOCK.onTheSpotTo[taker] : SALE_LOCK.onlyToDanilo
  }
/** What does not go on the gate's stall: what nobody buys, and decorations. */
export const stallLock: SaleLock = (doc, itemId) =>
  saleLock(doc, itemId) ?? (canGoOnStall(doc, itemId) ? undefined : SALE_LOCK.onlyToDanilo)
/** Why this item cannot be sold, in the receipt's rows, or nothing when it can. */
export function saleLock(doc: PlayerDoc, itemId: string): ReceiptRows | undefined {
  const gear = gearLock(doc, itemId)
  // The tool's own sentence is a toast's: too long for the receipt.
  if (gear && gear !== ANA_SHOP.tool) return [gear]
  if (!gear && isSellableItem(itemId)) return
  const kind = itemInfo(itemId)?.kind
  return (kind && SALE_LOCK_USE[kind]) ?? [SALE_LOCK.label]
}
/** What every sale list shows of the Bolsa: Danilo's box, Tia Lurdinha, Ana and the stall differ only in the deal. */
export function saleList(
  doc: PlayerDoc,
  dealOf: (entry: BagEntry, qty?: number) => Deal,
  lockOf: SaleLock = saleLock,
): Pick<BagView, 'entries' | 'detailsOf' | 'dealOf'> {
  return {
    entries: () => outgoingEntries(doc, lockOf),
    // A locked item quotes no price, even the rod in hand, which sells once another takes its place.
    detailsOf: ({ itemId }) => lockOf(doc, itemId)?.map((row) => [row]),
    dealOf: (entry, qty) => (entry.dimmed ? { kind: 'note', words: '' } : dealOf(entry, qty)),
  }
}
export function equipMessage(doc: PlayerDoc, itemId: string) {
  const name = itemName(itemId)
  return isRodItem(itemId) ? ANA_SHOP.using(name) : doc.fishing.bait === itemId ? name + ' no anzol' : ANA_SHOP.removed
}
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

/** What comes out of the Bolsa to stand somewhere: a decoration, a machine or the fence. */
const isLaid = (itemId: string): itemId is PlaceableId | FenceItemId => isPlaceableId(itemId) || isFenceItem(itemId)

/** The same Bolsa in every scene. Decorations stay visible outside their season and say where they go. */
export type PlaceAction = (id: PlaceableId | FenceItemId) => BagAction
/** The horse's whistle on this map (#888): why blowing it would bring no horse, and blowing it. */
export interface BagWhistle {
  block(): HorseRefusal | null
  blow(): void
}
/** What the things in the Bolsa can be used for where the player is; what is missing shows its plank locked. */
export interface BagUses {
  holdSeed?: (id: string) => void
  equip?: (id: string) => void
  place?: PlaceAction
  onLockedSeed?: (level: number, seedId: string) => void
  /** Every map gives it: a dish is eaten anywhere. */
  eat?: (product: DishId, quality: number) => void
  now?: () => number
  /** Missing where no horse comes. */
  whistle?: BagWhistle
}
export function createBagView(
  doc: PlayerDoc,
  { holdSeed, equip, place, onLockedSeed, eat, now, whistle }: BagUses = {},
): BagView {
  const whistleLock = () => (whistle ? whistle.block() : HORSE_REFUSAL.noHorsesHere)
  return {
    shop: true,
    minRows: 4,
    tabIcon: BAG_TAB_ICON.bag,
    cropOfSeed,
    actionOf: ({ itemId, quality, pendingLoot }) => {
      if (pendingLoot) return { label: 'Roubado', disabled: true }
      const dish = dishOf(itemId)
      if (dish) {
        if (doc.progress.level < dish.level) return { label: SHOP_TEXT.level(dish.level), locked: true, disabled: true }
        const label = 'Comer +' + dish.energy
        if (!eat) return { label, locked: true, disabled: true }
        const run = () => eat(dish.product, quality)
        if (now && mealBlock(doc, dish.product, now())) return { label, locked: true, disabled: true, onDisabled: run }
        return { label, icon: 'energia', run }
      }
      if (itemId === HORSE_WHISTLE.itemId)
        return whistleLock()
          ? { label: WHISTLE_TEXT.blow, locked: true, disabled: true }
          : { label: WHISTLE_TEXT.blow, run: () => whistle?.blow() }
      if (quality === 0 && place && canPlaceHere(doc.location.mapId, itemId) && isLaid(itemId)) return place(itemId)
      if (isRodItem(itemId) || isBaitItem(itemId)) {
        if (equippedRodId(doc) === itemId) return { label: ANA_SHOP.hand, disabled: true }
        const offer = FISHING_SHOP.find((row) => row.itemId === itemId)
        if (offer && doc.progress.level < offer.nivel)
          return { label: SHOP_TEXT.level(offer.nivel), locked: true, disabled: true }
        if (equip)
          return { label: doc.fishing.bait === itemId ? ANA_SHOP.takeOff : SHOP_TEXT.use, run: () => equip(itemId) }
      }
      const crop = quality === 0 ? cropOfSeed(itemId) : undefined
      if (crop && doc.progress.level < crop.unlockLevel) {
        return {
          label: SHOP_TEXT.plantLevel(crop.unlockLevel),
          locked: true,
          disabled: true,
          ...(onLockedSeed && { onDisabled: () => onLockedSeed(crop.unlockLevel, itemId) }),
        }
      }
      const seed = quality === 0 && (treeForSapling(itemId) || isTreeSeedId(itemId) || !!crop)
      if (seed && holdSeed) return { label: SHOP_TEXT.plant, run: () => holdSeed(itemId) }
      return {
        label: isLaid(itemId) ? SHOP_TEXT.place : seed ? SHOP_TEXT.plant : SHOP_TEXT.use,
        locked: true,
        disabled: true,
      }
    },
    title: () => HUD_TEXT.bag,
    emptyTitle: HUD_TEXT.emptyBag,
    entries: () => [
      ...stackEntries(doc.inventory).map((entry) => ({ ...entry, previewFrame: treeForSapling(entry.itemId)?.tree })),
      ...stackEntries(pendingLoot(doc)).map((entry) => ({ ...entry, pendingLoot: true })),
    ],
    detailsOf: ({ itemId }) => {
      const t = treeForSapling(itemId)
      if (t)
        return [
          [{ icon: t.fruit }, 'Produz ' + t.name.toLowerCase()],
          ['Plante na grama'],
          [FRUIT_TREE_SPACING + ' espaços entre pés'],
        ]
      if (itemId === HORSE_WHISTLE.itemId) return whistleRows(whistleLock())
      return undefined
    },
    descriptionOf: ({ itemId, pendingLoot }) => (pendingLoot ? 'LIBERA AO SAIR' : bagTipOf(itemId)),
    dealOf: (entry) =>
      entry.pendingLoot
        ? { kind: 'note', words: 'DA FAZENDA' }
        : isDecorationId(entry.itemId)
          ? { kind: 'note', words: decorationWords(decorationById(entry.itemId)) }
          : cropOfSeed(entry.itemId)
            ? { kind: 'note', words: SHOP_TEXT.seed }
            : shippingDeal(entry),
  }
}

/** What the whistle does, or why not here, in the receipt's rows. */
const whistleRows = (lock: HorseRefusal | null) =>
  ((lock && WHISTLE_TEXT.lock[lock]) ?? WHISTLE_TEXT.use).map((row) => [row])

/** What an item is for, said under its name in the Bolsa (undefined: its name says it). */
function bagTipOf(itemId: string): string | BagLine | undefined {
  if (isTreeSeedId(itemId)) return SHOP_TEXT.treeSeed
  if (isDish(itemId)) return [{ text: MEAL_TEXT.fills, small: true }, `+${satietyOf(itemId)}%`]
  if (FORAGE_IDS.has(itemId)) return 'VENDA OU GUARDE'
  return ANA_SHOP.tip[itemId]?.toUpperCase()
}

/** Only the owner can take a seed from the Bolsa into the hand; a visitor still eats and changes their rod and bait. */
export function createFarmBagViews(
  session: FarmSession,
  play: PlaySound,
  /** Taking back from the box did not fit in the Bolsa (#410). */
  bagFull: () => void,
  uses: Omit<BagUses, 'now'> = {},
): FarmBagViews {
  // The session keeps this doc object (an online answer rebuilds it in place), so views may hold it.
  const doc = session.store.doc
  const send = (command: PlayerCommand, sound: string) => {
    const { refusal } = session.run(command)
    play(refusal ? SOUND.denied : sound)
    if (refusal === FARM_REFUSAL.bagFull) bagFull()
  }
  const { holdSeed, place, ...always } = uses
  const bag = createBagView(doc, {
    ...always,
    ...(session.canWork && { holdSeed, place }),
    now: () => session.store.now(),
  })
  const toShip: BagView = {
    shop: true,
    heading: SHOP_TEXT.shipping,
    tabIcon: BAG_TAB_ICON.toShip,
    title: () => HUD_TEXT.sell,
    emptyTitle: HUD_TEXT.shippingEmpty,
    emptyIcon: BAG_TAB_ICON.inBox,
    ...saleList(doc, shippingDeal),
    actionOf: ({ itemId, quality, qty: max }) =>
      lockedAction(doc, itemId) ?? {
        label: SHOP_TEXT.send,
        max,
        startMax: true,
        run: (qty) => send({ type: FARM_COMMAND.ship, itemId, quality, qty }, SOUND.itemIn),
      },
  }
  const inBox: BagView = {
    shop: true,
    heading: SHOP_TEXT.shipping,
    tabIcon: BAG_TAB_ICON.inBox,
    title: () => HUD_TEXT.inBox,
    emptyTitle: HUD_TEXT.emptyBox,
    entries: () => stackEntries(doc.shipping.items),
    dealOf: shippingDeal,
    actionOf: ({ itemId, quality, qty }) => {
      const max = Math.min(qty, roomFor(doc.inventory, INVENTORY.bagSlots, itemId, quality))
      return max
        ? {
            label: SHOP_TEXT.take,
            max,
            startMax: true,
            run: (n) => send({ type: FARM_COMMAND.unship, itemId, quality, qty: n }, SOUND.itemIn),
          }
        : { label: SHOP_TEXT.full, disabled: true }
    },
  }
  return { bag: [bag], shipping: [toShip, inBox] }
}
