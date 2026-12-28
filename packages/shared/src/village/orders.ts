import { ORDERS } from '../constants/orders'
import { DAY_MS, HOUR_MS } from '../constants/time'
import { REPUTATION_POINTS } from '../constants/reputation'
import { addReputation, orderPayFor } from '../social/reputation'
import { bitePool } from '../fishing/bitePool'
import { fishItemId, rodRank } from '../fishing/catalogue'
import { homeSpotOf, rodOfDoc, spotLockedUntil } from '../fishing/fishing'
import { addItem, removeItem, totalOf, type ItemUnits } from '../inventory/inventory'
import { fitsInBag } from '../inventory/bag'
import { dailyCrateCandidates } from '../farming/seedCrate'
import { itemInfo, seedsUnlockedAt } from '../items/catalogue'
import { CROP_ROLE, ITEM_KIND, type CropSheet } from '../items/types'
import { MATERIAL_ID } from '../items/materials'
import { MINE_ORE, MINE_ORE_MIN_PICKAXE_TIER, oreOdds } from '../mine/constants'
import { isMineOpen } from '../mine/mineEntrance'
import { ORE_ITEM_ID } from '../mine/ores'
import type { XpGain } from '../commands/runFarmCommand'
import type { EpochMs, ItemStack, PlayerDoc, VillageOrder } from '../player/PlayerDoc'
import { awardXp } from '../progress/awardXp'
import { dayIncomeAt } from '../progress/dayIncome'
import { levelSpan } from '../progress/level'
import { BRAZIL_UTC_OFFSET_MS, brazilDayFrom, isBrazilNight } from '../time/brazilTime'
import { VILLAGE_NPC, type VillageNpcId } from './villageNpcs'

/**
 * The village's order board (#194): each board day (from 05:00 Brasília) a player finds 2 or 3 orders, one per NPC,
 * each for one item they can produce at their Nível. An order pays ORDERS.payFactor x the box's plain price of what it
 * asks; the day's orders together stay within ORDERS.dayIncomeShare of a DAY at the player's Nível. Drawn with the
 * server's dice the first time the board is read on a new day; delivered at any hour, lowest stars first.
 */

/** Who posts orders and what each of them asks for. */
export const ORDER_NPCS = [VILLAGE_NPC.lurdinha, VILLAGE_NPC.cida, VILLAGE_NPC.cedinho] as const
export type OrderNpc = (typeof ORDER_NPCS)[number]

/** What each NPC asks for: Tia Lurdinha's venda crops, Dona Cida's forge stone and firewood (and ore, `oreWanted`), Tio Cedinho firewood and fish. */
const WANTS: Readonly<Record<OrderNpc, readonly ('crops' | 'fish' | MaterialWant)[]>> = {
  [VILLAGE_NPC.lurdinha]: ['crops'],
  [VILLAGE_NPC.cida]: [MATERIAL_ID.pedra, MATERIAL_ID.lenha],
  [VILLAGE_NPC.cedinho]: [MATERIAL_ID.lenha, 'fish'],
}
type MaterialWant = typeof MATERIAL_ID.pedra | typeof MATERIAL_ID.lenha

/** The ores the forge smelts, never the gems (Lucas 2026-12-27). Bars come at 05:00, as the board turns, so none are asked. */
export const ASKED_ORES = [MINE_ORE.copper, MINE_ORE.silver, MINE_ORE.gold] as const

export const ORDER_REFUSAL = {
  /** No order of today's board at that place. */
  noOrder: 'order-none',
  /** Already delivered today. */
  delivered: 'order-delivered',
  /** The Bolsa holds fewer than the order asks. */
  notEnough: 'order-not-enough',
  /** The Bolsa has no room for the order's seed once its items leave (#410): the order stays open. */
  bagFull: 'bag-full',
} as const
export type OrderRefusal = (typeof ORDER_REFUSAL)[keyof typeof ORDER_REFUSAL]

/** The board's day: a Brasília day that turns at 05:00 with the village bell. */
export function orderDay(now: EpochMs): number {
  return brazilDayFrom(ORDERS.dayStartHour, now)
}

/** When the board turns next: today's orders go and new ones come. */
export function nextOrdersAt(now: EpochMs): EpochMs {
  return (orderDay(now) + 1) * DAY_MS + ORDERS.dayStartHour * HOUR_MS - BRAZIL_UTC_OFFSET_MS
}

/** What one candidate item can be asked for: its id and the most units an order may ask. */
interface Candidate {
  itemId: string
  maxQty: number
}

/** Items this player can produce now for what an NPC wants, each with its cap. */
function candidatesFor(doc: PlayerDoc, want: (typeof WANTS)[OrderNpc][number], fish: readonly string[]): Candidate[] {
  if (want === 'crops') {
    return seedsUnlockedAt(doc.progress.level).map((crop) => ({
      itemId: crop.id,
      maxQty: crop.units * ORDERS.maxHarvests,
    }))
  }
  if (want === 'fish') return fish.map((itemId) => ({ itemId, maxQty: ORDERS.maxFish }))
  return [{ itemId: want, maxQty: ORDERS.maxMaterials }]
}

/** Ores Dona Cida may ask of this player: their pickaxe breaks them and a floor they reached holds enough. */
function diggableOres(doc: PlayerDoc): Candidate[] {
  if (!isMineOpen(doc)) return []
  const floors = Array.from({ length: doc.mine.deepest }, (_, index) => oreOdds(index + 1))
  return ASKED_ORES.filter(
    (ore) =>
      (doc.tools.tiers.picareta ?? 0) >= MINE_ORE_MIN_PICKAXE_TIER[ore] &&
      floors.some((odds) => odds[ore] / 100 >= ORDERS.minRockShare),
  ).map((ore) => ({ itemId: ORE_ITEM_ID[ore], maxQty: ORDERS.maxOre[ore] }))
}

/**
 * The ore Dona Cida asks today, or none when it is a day for stone or wood. Drawn apart from what pays best, or gold
 * would push everything else off her orders.
 */
function oreWanted(doc: PlayerDoc, share: number, random: () => number): Candidate | null {
  const ores = diggableOres(doc).filter(({ itemId }) => orderPay(itemId, 1) <= share)
  if (ores.length === 0 || random() >= ORDERS.oreShare) return null
  return ores[Math.min(ores.length - 1, Math.floor(random() * ores.length))]!
}

/** Fish the farm's own water gives this player's rod, at the time and weather of the draw, once their Nível opens it; none without water. */
function catchableFish(doc: PlayerDoc, night: boolean, rain: boolean): string[] {
  const spot = homeSpotOf(doc)
  if (!spot || spotLockedUntil(doc, spot) !== null) return []
  const rod = rodOfDoc(doc).id
  return bitePool(spot, rod, night, undefined, rain)
    .filter(([fish, share]) => rodRank(fish.rod) <= rodRank(rod) && share >= ORDERS.minBiteShare)
    .map(([fish]) => fishItemId(fish))
}

/** An order's pay for `qty` units of an item: the factor over the box's plain price, in whole réis. */
export function orderPay(itemId: string, qty: number): number {
  return Math.floor(ORDERS.payFactor * (itemInfo(itemId)?.sellPrice ?? 0) * qty)
}

/** The Nível XP any order gives when delivered at this Nível, in whole XP: the same for every order of the board. */
export function orderXp(level: number): number {
  return Math.round(ORDERS.xpLevelShare * levelSpan(level))
}

/** The most the day's orders may pay together at a Nível. */
export function orderBudget(level: number): number {
  return dayIncomeAt(level) * ORDERS.dayIncomeShare
}

/** Draws a board day's orders: 2 or 3 NPCs, each asking one affordable item in as many units as their share allows. */
export function drawOrders(doc: PlayerDoc, random: () => number, night = false, rain = false): VillageOrder[] {
  const { min, max } = ORDERS.perDay
  const count = min + Math.floor(random() * (max - min + 1))
  const share = orderBudget(doc.progress.level) / count
  const npcs = shuffled(ORDER_NPCS, random).slice(0, count)
  // If both post orders, leave wood to Cedinho when he cannot ask for a fish.
  const fish = npcs.includes(VILLAGE_NPC.cedinho) ? catchableFish(doc, night, rain) : []
  const reserveWood =
    npcs.includes(VILLAGE_NPC.cedinho) &&
    npcs.includes(VILLAGE_NPC.cida) &&
    !fish.some((id) => orderPay(id, 1) <= share)
  const orders: VillageOrder[] = []
  for (const npc of npcs) {
    // Two NPCs never ask for the same item on one day (Dona Cida and Tio Cedinho both burn firewood).
    const asked = new Set(orders.map((order) => order.itemId))
    if (reserveWood && npc === VILLAGE_NPC.cida) asked.add(MATERIAL_ID.lenha)
    const ore = npc === VILLAGE_NPC.cida ? oreWanted(doc, share, random) : null
    const wanted = ore ? [ore] : WANTS[npc].flatMap((want) => candidatesFor(doc, want, fish))
    const sized = wanted
      .filter((candidate) => !asked.has(candidate.itemId))
      .filter((candidate) => orderPay(candidate.itemId, 1) > 0 && orderPay(candidate.itemId, 1) <= share)
      .map((candidate) => sizedOrder(npc, candidate, share))
    if (sized.length === 0) continue
    const best = Math.max(...sized.map((order) => order.pay))
    const worthIt = sized.filter((order) => order.pay >= best * ORDERS.minShareOfBest)
    const order = worthIt[Math.floor(random() * worthIt.length)]!
    order.extra = earnsExtra(order.itemId) ? rareSeed(doc.progress.level, random) : null
    orders.push(order)
  }
  return orders
}

/** Kinds whose orders also give a rare seed (#196): what the NPCs need besides the venda's crops. */
const EXTRA_KINDS: readonly string[] = [ITEM_KIND.material, ITEM_KIND.ore, ITEM_KIND.fish]

/** Whether an order for this item gives a rare seed besides its pay. */
export function earnsExtra(itemId: string): boolean {
  const kind = itemInfo(itemId)?.kind
  return kind !== undefined && EXTRA_KINDS.includes(kind)
}

/** The rare seeds an order may give at this Nível: the ladder's seeds of the day, as the ones with a role are cheaper (#324). */
export function rareSeedCrops(level: number): CropSheet[] {
  return dailyCrateCandidates(level).filter((crop) => crop.role === CROP_ROLE.steady)
}

/** One rare seed this Nível can plant, drawn with the dice; none while there is none to give (Nível 6). */
function rareSeed(level: number, random: () => number): string | null {
  const pool = rareSeedCrops(level)
  if (pool.length === 0) return null
  return pool[Math.min(pool.length - 1, Math.floor(random() * pool.length))]!.seedId
}

/** As many units as the share pays for, within the item's cap. */
function sizedOrder(npc: OrderNpc, candidate: Candidate, share: number): VillageOrder {
  const unitPay = ORDERS.payFactor * itemInfo(candidate.itemId)!.sellPrice
  const qty = Math.max(1, Math.min(candidate.maxQty, Math.floor(share / unitPay)))
  return { npc, itemId: candidate.itemId, qty, pay: orderPay(candidate.itemId, qty), done: false, extra: null }
}

/** Today's board: drawn again when the board day turned since it was last drawn. Returns whether it was redrawn. */
export function settleOrders(doc: PlayerDoc, now: EpochMs, random: () => number, rain = false): boolean {
  const day = orderDay(now)
  if (doc.orders.day === day) return false
  doc.orders = { day, list: drawOrders(doc, random, isBrazilNight(now), rain) }
  return true
}

/** Why the order at `index` cannot be delivered now, or null when it can (the board must be settled first). */
export function checkDeliverOrder(doc: PlayerDoc, index: number): OrderRefusal | null {
  const order = doc.orders.list[index]
  if (!order) return ORDER_REFUSAL.noOrder
  if (order.done) return ORDER_REFUSAL.delivered
  if (totalOf(doc.inventory, order.itemId) < order.qty) return ORDER_REFUSAL.notEnough
  if (order.extra && !fitsInBag(doc, [{ itemId: order.extra, qty: ORDERS.extraSeedQty }], orderUnits(doc, order))) {
    return ORDER_REFUSAL.bagFull
  }
  return null
}

/** The stacks an order takes out of the Bolsa: fewest stars first. */
function orderUnits(doc: PlayerDoc, order: VillageOrder): ItemUnits[] {
  const units: ItemUnits[] = []
  let left = order.qty
  for (const stack of stacksFewestStarsFirst(doc.inventory, order.itemId)) {
    if (left === 0) break
    const taken = Math.min(left, stack.qty)
    units.push({ itemId: order.itemId, qty: taken, quality: stack.quality })
    left -= taken
  }
  return units
}

/** What a delivered order gave: its pay and its Nível XP. */
export interface OrderReward {
  reis: number
  xpGain: XpGain
}

/**
 * Hands an order over: its units leave the Bolsa (fewest stars first), its pay lands in the purse, its XP in the
 * Nível, its seed in the Bolsa.
 */
export function deliverOrder(doc: PlayerDoc, index: number, now: EpochMs): OrderReward | OrderRefusal {
  const refusal = checkDeliverOrder(doc, index)
  if (refusal) return refusal
  const order = doc.orders.list[index]!
  for (const unit of orderUnits(doc, order)) removeItem(doc.inventory, unit.itemId, unit.qty, unit.quality)
  order.done = true
  const reis = orderPayFor(doc, order.pay, now)
  doc.wallet.reis += reis
  addReputation(doc, REPUTATION_POINTS.villageOrder, now)
  if (order.extra) addItem(doc.inventory, order.extra, ORDERS.extraSeedQty)
  const xp = orderXp(doc.progress.level)
  const levelsGained = awardXp(doc, xp, now)
  return { reis, xpGain: { xp, levelsGained, level: doc.progress.level } }
}

function stacksFewestStarsFirst(inventory: readonly ItemStack[], itemId: string): ItemStack[] {
  return inventory
    .filter((stack) => stack.itemId === itemId)
    .map((stack) => ({ ...stack }))
    .sort((a, b) => a.quality - b.quality)
}

/** A shuffled copy (Fisher-Yates with the given dice). */
function shuffled<T>(items: readonly T[], random: () => number): T[] {
  const copy = [...items]
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[copy[i], copy[j]] = [copy[j]!, copy[i]!]
  }
  return copy
}

/** Whether a VillageNpcId posts orders. */
export function isOrderNpc(npc: VillageNpcId): npc is OrderNpc {
  return (ORDER_NPCS as readonly string[]).includes(npc)
}
