import { PRESS_BUCKETS, PRESS_HOURS } from '../constants/machines'
import { QUALITY_TIERS } from '../constants/player'
import { HOUR_MS } from '../constants/time'
import { FARM_REFUSAL, type FarmRefusal } from '../farming/plots'
import { fitsInBag } from '../inventory/bag'
import { addItem, removeItem } from '../inventory/inventory'
import { BARN_ITEM_ID, CHEESE_ITEM_OF } from '../items/barn'
import type { EpochMs, PlacedPiece, PlayerDoc, Quality } from '../player/PlayerDoc'

export function isPressMilk(milk: unknown): milk is typeof BARN_ITEM_ID.leiteVaca | typeof BARN_ITEM_ID.leiteCabra {
  return milk === BARN_ITEM_ID.leiteVaca || milk === BARN_ITEM_ID.leiteCabra
}

/** Placement ids are stable across moves. Reach is checked by the room before dispatch. */
export function pressOf(doc: PlayerDoc, id: number) {
  return doc.layout.placed.find((p) => p.id === id && p.frame === 'prensa' && p.map === doc.location.mapId)
}

/** A cheese press as whoever is on the farm sees it: where it stands and what it is at. */
export type PressView = Pick<PlacedPiece, 'id' | 'map' | 'press'>
export function pressesView(doc: PlayerDoc): PressView[] {
  return doc.layout.placed
    .filter(({ frame }) => frame === 'prensa')
    .map(({ id, map, press }) => ({ id, map, press: press ?? null }))
}

export function pressMilk(doc: PlayerDoc, id: number, milk: string, tier: Quality, now: EpochMs): FarmRefusal | null {
  const piece = pressOf(doc, id)
  if (!piece) return FARM_REFUSAL.locked
  if (piece.press) return FARM_REFUSAL.machineBusy
  if (!isPressMilk(milk) || !Number.isInteger(tier) || tier < 0 || tier >= QUALITY_TIERS)
    return FARM_REFUSAL.notEnoughItems
  if (!removeItem(doc.inventory, milk, PRESS_BUCKETS, tier)) return FARM_REFUSAL.notEnoughItems
  piece.press = { milk, tier, startedAt: now, readyAt: now + PRESS_HOURS * HOUR_MS }
  return null
}

export function cheeseForMilk(milk: typeof BARN_ITEM_ID.leiteCabra | typeof BARN_ITEM_ID.leiteVaca) {
  return CHEESE_ITEM_OF[milk === BARN_ITEM_ID.leiteCabra ? 'cabra' : 'vaca']
}

export function collectCheese(doc: PlayerDoc, id: number, now: EpochMs): FarmRefusal | null {
  const piece = pressOf(doc, id)
  if (!piece) return FARM_REFUSAL.locked
  if (!piece.press) return FARM_REFUSAL.nothingToHarvest
  const { milk, tier, readyAt } = piece.press
  if (now < readyAt) return FARM_REFUSAL.tooSoon
  const itemId = cheeseForMilk(milk)
  if (!fitsInBag(doc, [{ itemId, qty: 1, quality: tier }])) return FARM_REFUSAL.bagFull
  addItem(doc.inventory, itemId, 1, tier)
  piece.press = null
  return null
}
