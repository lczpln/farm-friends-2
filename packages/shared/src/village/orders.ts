import type { CharacterLook } from '../account/characterLook'
import { hasGatheredInBrejo } from '../brejo/gather'
import { WILSO_LOOK } from '../brejo/wilsoLook'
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
import { FORAGE, MATERIAL_ID, type MaterialId } from '../items/materials'
import { MINE_ORE, MINE_ORE_MIN_PICKAXE_TIER, oreOdds } from '../mine/constants'
import { isMineOpen } from '../mine/mineEntrance'
import { ORE_ITEM_ID } from '../mine/ores'
import type { XpGain } from '../commands/runFarmCommand'
import type { EpochMs, ItemStack, PlayerDoc, VillageOrder } from '../player/PlayerDoc'
import { awardXp } from '../progress/awardXp'
import { dayIncomeAt } from '../progress/dayIncome'
import { levelSpan } from '../progress/level'
import { BRAZIL_UTC_OFFSET_MS, brazilDayFrom, isBrazilNight } from '../time/brazilTime'
import { VILLAGE_NPC, VILLAGE_NPCS } from './villageNpcs'

/**
 * The village's order board (#194): each board day (from 05:00 Brasília) a player finds 3 orders, each
 * from another villager and for one item they can produce at their Nível. An order pays ORDERS.payFactor x the box's plain price of what it
 * asks; the day's orders together stay within ORDERS.dayIncomeShare of a DAY at the player's Nível. Drawn with the
 * server's dice the first time the board is read on a new day; delivered at any hour, lowest stars first.
 */

/** Who posts orders: the day's are drawn among them (Lucas 2026-12-29). Wilso keeps the clinic, out of the village's own people. */
export const ORDER_NPCS = [
  VILLAGE_NPC.lurdinha,
  VILLAGE_NPC.cida,
  VILLAGE_NPC.cedinho,
  VILLAGE_NPC.ana,
  VILLAGE_NPC.guilherme,
  'wilso',
] as const
export type OrderNpc = (typeof ORDER_NPCS)[number]

/** The name and the head on an order's ticket. */
export const ORDER_CUSTOMERS: Readonly<Record<OrderNpc, { name: string; look: CharacterLook }>> = {
  lurdinha: VILLAGE_NPCS.lurdinha,
  cida: VILLAGE_NPCS.cida,
  cedinho: VILLAGE_NPCS.cedinho,
  ana: VILLAGE_NPCS.ana,
  guilherme: VILLAGE_NPCS.guilherme,
  wilso: { name: 'Wilso', look: WILSO_LOOK },
}

/** The crops each asks for (Lucas 2026-12-29); Tia Lurdinha's venda takes any. */
export const ORDER_CROPS = {
  /** Fodder for his horses. */
  guilherme: ['milheto', 'cenoura', 'beterraba', 'milho', 'aveia', 'sorgo', 'linhaca', 'cevada'],
  /** Herbs and roots. */
  wilso: ['manjericao', 'coentro', 'salsa', 'hortela', 'ora-pro-nobis', 'alho', 'gengibre', 'curcuma'],
  /** Bait. */
  ana: ['milho'],
  cedinho: ['feijao', 'milho'],
} as const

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

/** Up to two harvests of each of these crops the player's Nível has unlocked. */
function cropsFor(doc: PlayerDoc, ids?: readonly string[]): Candidate[] {
  return seedsUnlockedAt(doc.progress.level)
    .filter((crop) => !ids || ids.includes(crop.id))
    .map((crop) => ({ itemId: crop.id, maxQty: crop.units * ORDERS.maxHarvests }))
}

const materials = (maxQty: number, ...ids: MaterialId[]): Candidate[] => ids.map((itemId) => ({ itemId, maxQty }))

/** A find of the Brejo do Sapo, only for who already picked it there: the board never tells of the place. */
const brejoFind = (doc: PlayerDoc, itemId: 'taboa' | 'aguape'): Candidate[] =>
  hasGatheredInBrejo(doc, itemId) ? materials(ORDERS.maxBrejoFinds, itemId) : []

/**
 * What an NPC may ask of this player, by kind: only what they can get now (Lucas 2026-12-29). A kind is drawn before
 * its item, or what pays best would push the grass, the wood and the finds off the board.
 */
function wantsOf(npc: OrderNpc, doc: PlayerDoc, night: boolean, rain: boolean): Candidate[][] {
  switch (npc) {
    case 'lurdinha':
      return [cropsFor(doc)]
    case 'cida':
      return [materials(ORDERS.maxMaterials, MATERIAL_ID.pedra, MATERIAL_ID.lenha)]
    case 'cedinho':
      return [materials(ORDERS.maxMaterials, MATERIAL_ID.lenha), cropsFor(doc, ORDER_CROPS.cedinho)]
    case 'ana':
      return [
        catchableFish(doc, night, rain).map((itemId) => ({ itemId, maxQty: ORDERS.maxFish })),
        cropsFor(doc, ORDER_CROPS.ana),
        brejoFind(doc, MATERIAL_ID.taboa),
      ]
    case 'guilherme':
      return [materials(ORDERS.maxGrass, MATERIAL_ID.capim), cropsFor(doc, ORDER_CROPS.guilherme)]
    case 'wilso':
      return [
        cropsFor(doc, ORDER_CROPS.wilso),
        doc.farm.biome === 'mata' ? materials(ORDERS.maxMushrooms, FORAGE.mata) : [],
        brejoFind(doc, MATERIAL_ID.aguape),
      ]
  }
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

/** Draws a board day's orders: villagers in any order, passing over who has nothing the player can get. */
export function drawOrders(doc: PlayerDoc, random: () => number, night = false, rain = false): VillageOrder[] {
  const share = orderBudget(doc.progress.level) / ORDERS.perDay
  const orders: VillageOrder[] = []
  for (const npc of shuffled(ORDER_NPCS, random)) {
    if (orders.length === ORDERS.perDay) break
    // Two NPCs never ask for the same item on one day (Dona Cida and Tio Cedinho both burn firewood).
    const asked = new Set(orders.map((order) => order.itemId))
    const ore = npc === VILLAGE_NPC.cida ? oreWanted(doc, share, random) : null
    const kinds = (ore ? [[ore]] : wantsOf(npc, doc, night, rain))
      .map((wanted) =>
        wanted
          .filter(({ itemId }) => !asked.has(itemId) && orderPay(itemId, 1) > 0 && orderPay(itemId, 1) <= share)
          .map((candidate) => sizedOrder(npc, candidate, share)),
      )
      .filter((sized) => sized.length > 0)
    if (kinds.length === 0) continue
    const sized = kinds[Math.floor(random() * kinds.length)]!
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

/** Whether an order's `npc` is somebody who posts orders. */
export function isOrderNpc(npc: string): npc is OrderNpc {
  return (ORDER_NPCS as readonly string[]).includes(npc)
}
