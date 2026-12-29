import type { ForgeTool } from '../constants/tools'
import { FARM_REFUSAL, type FarmRefusal } from '../farming/plots'
import { fitsInBag } from '../inventory/bag'
import { addItem } from '../inventory/inventory'
import type { EpochMs, Parcel, PlayerDoc } from '../player/PlayerDoc'
import { receiveForgedTool } from '../village/forge'
import { VILLAGE_NPC, type VillageNpcId } from '../village/villageNpcs'
import { LETTER_KIND } from './letters'
import { parcelDay } from './parcelDay'
import type { ReadMail } from './readMail'

/**
 * Everything ordered from an NPC comes in the mailbox when the village opens (Lucas 2026-12-27): Ana's rods and baits,
 * Dona Cida's tools, crafts and the bars she smelted. A new kind of order is one more queue here, never a way of its own.
 */

/** Puts what each NPC owes in one envelope per day it was ordered on; returns how many envelopes came. */
export function deliverParcels(doc: PlayerDoc, now: EpochMs): number {
  const today = parcelDay(now)
  const isDue = (order: { day: number }): boolean => order.day < today
  const { fishing, forge } = doc
  const tools = forge.orders.filter(isDue).map(({ tool, tier, day }): Parcel => ({ itemId: tool, qty: 1, day, tier }))
  const envelopes =
    putInMailbox(doc, VILLAGE_NPC.ana, fishing.orders.filter(isDue), now) +
    putInMailbox(doc, VILLAGE_NPC.cida, [...tools, ...forge.smelts.filter(isDue), ...forge.crafts.filter(isDue)], now)
  if (envelopes === 0) return 0
  fishing.orders = fishing.orders.filter((order) => !isDue(order))
  forge.orders = forge.orders.filter((order) => !isDue(order))
  forge.smelts = forge.smelts.filter((smelt) => !isDue(smelt))
  forge.crafts = forge.crafts.filter((craft) => !isDue(craft))
  return envelopes
}

function putInMailbox(doc: PlayerDoc, from: VillageNpcId, parcels: readonly Parcel[], now: EpochMs): number {
  const byDay = new Map<number, Parcel[]>()
  for (const parcel of parcels) byDay.set(parcel.day, [...(byDay.get(parcel.day) ?? []), parcel])
  for (const [day, attachments] of byDay) {
    doc.mailbox.push({
      id: `${from}-parcel-${day}`,
      from,
      kind: LETTER_KIND.order,
      unlocks: [],
      attachments,
      receivedAt: now,
      readAt: null,
    })
  }
  return byDay.size
}

/** The client identifies the letter and optionally one item, never the quantity. As with gifts, check
 * the whole selection together before moving anything. Only the last pickup archives the envelope. */
export function claimOrder(doc: PlayerDoc, id: string, now: EpochMs, itemId?: string): ReadMail | FarmRefusal | null {
  const letter = doc.mailbox.find((entry) => entry.id === id)
  if (!letter?.attachments || letter.claimedAt !== undefined) return FARM_REFUSAL.noLetter
  const rows = letter.attachments.filter(
    (row) => row.claimedAt === undefined && (itemId === undefined || row.itemId === itemId),
  )
  if (!rows.length) return FARM_REFUSAL.noLetter
  // A forged tool takes the old one's place, never a slot.
  const items = rows.filter((row) => row.tier === undefined)
  if (!fitsInBag(doc, items)) return FARM_REFUSAL.bagFull
  for (const row of rows) {
    if (row.tier === undefined) addItem(doc.inventory, row.itemId, row.qty)
    else receiveForgedTool(doc, row.itemId as ForgeTool, row.tier)
    row.claimedAt = now
  }
  letter.readAt ??= now
  if (letter.attachments.some((row) => row.claimedAt === undefined)) return null
  doc.mailbox.splice(doc.mailbox.indexOf(letter), 1)
  return { ...letter, readAt: letter.readAt, claimedAt: now }
}
