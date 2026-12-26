import {
  canGoOnStall,
  INVENTORY,
  itemInfo,
  roomFor,
  STALL,
  slotEarnings,
  stallEarnings,
  stallPriceBand,
  type PlayerDoc,
  type StallOffer,
  type StallSlot,
} from '@ff2/shared'
import { GATE_STALL, GATE_STALL_TEXT } from '../constants/gateStall'
import { SHOP_TEXT } from '../constants/shop'
import { BAG_TAB_ICON, COIN_ICON } from '../constants/ui'
import { gearLock, lockedAction, outgoingEntries, stackName } from '../farm/bagViews'
import type { BagAction, BagEntry, BagLine, BagPoint, BagView } from '../ui/BagPanel'
import { formatReis } from '../ui/formatReis'
import { stallPriceChoice } from './stallPrice'

/** What the owner asks for on their stall's sheet; `cell` is where the thing leaves from on the screen. */
export interface OwnStallActions {
  put(offer: StallOffer, cell: BagPoint): void
  withdraw(slot: number, qty: number, cell: BagPoint): void
  /** No slot: every one. */
  collect(slot: number | undefined, cell: BagPoint): void
  /** Turns to the Bolsa tab. */
  choose(): void
}

/** The tabs of the owner's sheet. */
export const OWN_STALL_TAB = { stall: 0, bag: 1 } as const

/** The entry of the stall as a whole: no slot is picked. */
const WHOLE = -1

const itemName = (entry: BagEntry): string => stackName(entry) ?? itemInfo(entry.itemId)?.name ?? entry.itemId
const coin = { icon: COIN_ICON }
const small = (text: string): BagLine => [{ text, small: true }]

/**
 * The owner's stall (#765, Lucas 2026-12-25, look 4-A): its four slots with "Coletar tudo" while none is picked, and the
 * Bolsa beside it to choose what goes on sale and for how much.
 */
export function ownStallViews(doc: PlayerDoc, plus: BagEntry['artwork'], act: OwnStallActions): readonly BagView[] {
  const slotOf = (entry: BagEntry): StallSlot | null => (entry.slot === undefined ? null : doc.stall.slots[entry.slot]!)
  return [slotsView(doc, plus, act, slotOf), offerView(doc, act)]
}

function slotsView(
  doc: PlayerDoc,
  plus: BagEntry['artwork'],
  act: OwnStallActions,
  slotOf: (entry: BagEntry) => StallSlot | null,
): BagView {
  const roomOf = ({ itemId, quality }: StallSlot) => roomFor(doc.inventory, INVENTORY.bagSlots, itemId, quality)
  return {
    shop: true,
    heading: GATE_STALL_TEXT.ownHeading,
    tabIcon: GATE_STALL.icon,
    keepTitle: true,
    title: () => GATE_STALL_TEXT.ownTab,
    emptyTitle: GATE_STALL_TEXT.empty,
    slots: () => STALL.slots,
    entries: () =>
      doc.stall.slots.map((slot, index) =>
        slot
          ? slotEntry(slot, index)
          : { itemId: '', quality: 0, qty: 0, label: '', slot: index, artwork: plus, opensTab: OWN_STALL_TAB.bag },
      ),
    whole: () => wholeEntry(doc),
    nameOf: (entry) => {
      const slot = slotOf(entry)
      if (slot) return slot.qty > 0 && slot.sold > 0 ? GATE_STALL_TEXT.withSold(itemName(entry), slot.sold) : undefined
      if (entry.itemId === COIN_ICON) return GATE_STALL_TEXT.toCollect
      return doc.stall.slots.some(Boolean) ? GATE_STALL_TEXT.nothingToCollect : GATE_STALL_TEXT.empty
    },
    dealOf: () => ({ kind: 'note', words: '' }),
    detailsOf: (entry, qty) => {
      const slot = slotOf(entry)
      return slot ? slotLines(doc, slot, qty) : wholeLines(doc)
    },
    actionOf: (entry): BagAction | undefined => {
      const slot = slotOf(entry)
      const collect = (label: string, index?: number): BagAction => ({
        label,
        icon: COIN_ICON,
        run: (_qty, cell) => act.collect(index, cell),
      })
      if (!slot) {
        if (stallEarnings(doc) > 0) return collect(GATE_STALL_TEXT.collectAll)
        return doc.stall.slots.includes(null) ? { label: GATE_STALL_TEXT.choose, run: () => act.choose() } : undefined
      }
      if (slot.qty === 0) return collect(GATE_STALL_TEXT.collect, entry.slot)
      const max = Math.min(slot.qty, roomOf(slot))
      if (max === 0) return { label: SHOP_TEXT.full, disabled: true }
      return {
        label: GATE_STALL_TEXT.take,
        icon: slot.sold > 0 && max === slot.qty ? COIN_ICON : undefined,
        max,
        startMax: true,
        run: (qty, cell) => act.withdraw(entry.slot!, qty, cell),
      }
    },
  }
}

function slotEntry(slot: StallSlot, index: number): BagEntry {
  const { itemId, quality, qty, sold } = slot
  const soldOut = qty === 0
  return {
    itemId,
    quality: soldOut ? 0 : quality,
    qty,
    label: soldOut ? formatReis(slotEarnings(slot)) : String(qty),
    slot: index,
    ...(soldOut && { cellIcon: COIN_ICON }),
    ...(!soldOut && sold > 0 && { badge: COIN_ICON }),
  }
}

function wholeEntry(doc: PlayerDoc): BagEntry {
  const itemId = stallEarnings(doc) > 0 ? COIN_ICON : GATE_STALL.icon
  return { itemId, quality: 0, qty: 0, label: '', slot: WHOLE }
}

function wholeLines(doc: PlayerDoc): readonly BagLine[] {
  const total = stallEarnings(doc)
  if (total === 0) {
    const hint = doc.stall.slots.some(Boolean) ? GATE_STALL_TEXT.nothingToCollectHint : GATE_STALL_TEXT.emptyHint
    return [small(hint)]
  }
  const units = doc.stall.slots.reduce((sum, slot) => sum + (slot?.sold ?? 0), 0)
  return [[GATE_STALL_TEXT.soldUnits(units)], [`Total ${formatReis(total)}`, coin]]
}

function slotLines(doc: PlayerDoc, slot: StallSlot, qty: number): readonly BagLine[] {
  const { itemId, quality, price, sold } = slot
  if (slot.qty === 0) return [[`${sold} × ${formatReis(price)}`], [`Total ${formatReis(slotEarnings(slot))}`, coin]]
  const held = doc.inventory
    .filter((stack) => stack.itemId === itemId && stack.quality === quality)
    .reduce((sum, stack) => sum + stack.qty, 0)
  const lines: BagLine[] = [
    [GATE_STALL_TEXT.onStall(slot.qty, formatReis(price)), coin],
    [GATE_STALL_TEXT.bagChange(held, held + qty)],
  ]
  if (sold > 0 && qty === slot.qty) lines.push([GATE_STALL_TEXT.alsoCollects(formatReis(slotEarnings(slot))), coin])
  return lines
}

function offerView(doc: PlayerDoc, act: OwnStallActions): BagView {
  return {
    shop: true,
    heading: GATE_STALL_TEXT.offerHeading,
    tabIcon: BAG_TAB_ICON.bag,
    title: () => GATE_STALL_TEXT.offerTab,
    emptyTitle: GATE_STALL_TEXT.offerEmpty,
    entries: () => outgoingEntries(doc, true).filter((entry) => entry.dimmed || canGoOnStall(doc, entry.itemId)),
    nameOf: stackName,
    descriptionOf: ({ itemId }) => gearLock(doc, itemId)?.toUpperCase(),
    dealOf: () => ({ kind: 'note', words: '' }),
    actionOf: ({ itemId, quality, qty: max }) => {
      const locked = lockedAction(doc, itemId)
      if (locked) return locked
      if (!doc.stall.slots.includes(null)) return { label: GATE_STALL_TEXT.full, disabled: true }
      return {
        label: GATE_STALL_TEXT.put,
        max,
        startMax: true,
        price: stallPriceChoice(stallPriceBand(itemId, quality)),
        run: (qty, cell, price) => act.put({ itemId, quality, qty, price: price! }, cell),
      }
    },
  }
}
