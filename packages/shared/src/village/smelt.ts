import { addItem, countOf, removeItem } from '../inventory/inventory'
import { BAR_ITEM_ID } from '../items/bars'
import { ORE_ITEM_ID } from '../mine/ores'
import { parcelDay } from '../mail/parcelDay'
import type { EpochMs, ItemStack, PlayerDoc } from '../player/PlayerDoc'
import { FORGE_REFUSAL, isForgeOpenAt, type ForgeRefusal } from './forge'

/** Smelting at Dona Cida's forge (#173): ore and a small fee in réis, no charcoal. */
export const SMELT = {
  /** Ores of one metal that make one bar. */
  oresPerBar: 2,
} as const

/** What Dona Cida asks for each bar, by ore, in réis: small beside the price of the tool (Lucas 2026-12-26). */
export const SMELT_FEE: Readonly<Record<string, number>> = {
  [ORE_ITEM_ID.copper]: 20,
  [ORE_ITEM_ID.silver]: 100,
  [ORE_ITEM_ID.gold]: 500,
}

/** The bar each ore smelts into. */
export const BAR_OF_ORE: Readonly<Record<string, string>> = {
  [ORE_ITEM_ID.copper]: BAR_ITEM_ID.copper,
  [ORE_ITEM_ID.silver]: BAR_ITEM_ID.silver,
  [ORE_ITEM_ID.gold]: BAR_ITEM_ID.gold,
}

/** Why the forge cannot take this ore now (besides FORGE_REFUSAL.closed / farFromBoard). */
export const SMELT_REFUSAL = {
  /** Not an ore the forge smelts. */
  notOre: 'nao-e-minerio',
  /** Fewer ores than the bars asked for (a single ore cannot be smelted). */
  notEnoughOre: 'falta-minerio',
} as const
export type SmeltRefusal = (typeof SMELT_REFUSAL)[keyof typeof SMELT_REFUSAL] | ForgeRefusal

/** Where the order is placed: at Dona Cida's anvil by day, or on the board at her door at any hour (#171). */
export type SmeltPlace = { kind: 'anvil'; atPost: boolean } | { kind: 'board'; atBoard: boolean }

export function isSmeltPlaceKind(value: unknown): value is SmeltPlace['kind'] {
  return value === 'anvil' || value === 'board'
}

export function isSmeltableOre(value: unknown): value is string {
  return typeof value === 'string' && value in BAR_OF_ORE
}

/** Bars the player's ore of this kind can make now. */
export function barsFromOre(doc: PlayerDoc, oreId: string): number {
  return Math.floor(countOf(doc.inventory, oreId) / SMELT.oresPerBar)
}

/** What Dona Cida asks to smelt `bars` bars from this ore, in réis. */
export function smeltPrice(oreId: string, bars: number): number {
  return (SMELT_FEE[oreId] ?? 0) * bars
}

/** Bars the player can have smelted now: their ore makes them and their réis pay for them. */
export function barsAffordable(doc: PlayerDoc, oreId: string): number {
  return Math.min(barsFromOre(doc, oreId), Math.floor(doc.wallet.reis / smeltPrice(oreId, 1)))
}

export function forgePlaceRefusal(place: SmeltPlace, now: EpochMs): ForgeRefusal | null {
  if (place.kind === 'board') return place.atBoard ? null : FORGE_REFUSAL.farFromBoard
  return place.atPost && isForgeOpenAt(now) ? null : FORGE_REFUSAL.closed
}

/** Why `bars` bars cannot be smelted from this ore now, or null. */
export function checkSmelt(
  doc: PlayerDoc,
  oreId: string,
  bars: number,
  now: EpochMs,
  place: SmeltPlace,
): SmeltRefusal | null {
  const refusal = forgePlaceRefusal(place, now)
  if (refusal) return refusal
  if (!isSmeltableOre(oreId)) return SMELT_REFUSAL.notOre
  if (!Number.isInteger(bars) || bars < 1 || bars > barsFromOre(doc, oreId)) return SMELT_REFUSAL.notEnoughOre
  if (doc.wallet.reis < smeltPrice(oreId, bars)) return FORGE_REFUSAL.notEnoughReis
  return null
}

/**
 * Leaves the ore with Dona Cida (#173): the ore and her fee are taken at once and the bars come in the mailbox
 * at the next 05:00 Brasília (`deliverParcels`). Returns the refusal and changes nothing when it cannot.
 */
export function smeltOre(
  doc: PlayerDoc,
  oreId: string,
  bars: number,
  now: EpochMs,
  place: SmeltPlace,
): SmeltRefusal | null {
  const refusal = checkSmelt(doc, oreId, bars, now, place)
  if (refusal) return refusal
  doc.wallet.reis -= smeltPrice(oreId, bars)
  removeItem(doc.inventory, oreId, bars * SMELT.oresPerBar)
  const itemId = BAR_OF_ORE[oreId]!
  const day = parcelDay(now)
  const waiting = doc.forge.smelts.find((smelt) => smelt.itemId === itemId && smelt.day === day)
  if (waiting) waiting.qty += bars
  else doc.forge.smelts.push({ itemId, qty: bars, day })
  return null
}

/** Bars waiting at the forge for the next 05:00, by bar. */
export function smeltsWaiting(doc: PlayerDoc): ItemStack[] {
  const waiting: ItemStack[] = []
  for (const { itemId, qty } of doc.forge.smelts) addItem(waiting, itemId, qty)
  return waiting
}
