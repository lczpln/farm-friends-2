import { MAP_ID } from '../maps/mapIds'
import type { PlayerDoc } from '../player/PlayerDoc'
import { bedside, BREJO_CROSSING, BREJO_PAD, marshDepth, onRiverStones, swamped } from './maps'
import { brejoDistance } from './deck'
import { brejoTideAt, CONSULTATION_FEE, settleBrejoVisit } from './tide'

/** Rescue now. At the bedside Wilso will honour a waiver even if the balance has risen. */
export function rescueAtClinic(doc: PlayerDoc, fromRiver = false) {
  if (doc.location.mapId === MAP_ID.clinic) return
  const charge = doc.wallet.reis >= CONSULTATION_FEE ? CONSULTATION_FEE : 0
  doc.location = { mapId: MAP_ID.clinic, ...bedside }
  doc.fishing.cast = null
  delete doc.brejoEnteredAt
  doc.rescue = { charge, pending: true, ...(fromRiver && { fromRiver }) }
  return doc.rescue
}

/**
 * Called at the price line. The room saves the balance and clears the pending visit
 * together. Retrying after a lost reply or reading an old paid receipt costs zero.
 */
export function payRescue(doc: PlayerDoc): number {
  if (doc.location.mapId !== MAP_ID.clinic || !doc.rescue) return 0
  const { pending, charge } = doc.rescue
  const paid = pending && doc.wallet.reis >= charge ? charge : 0
  doc.wallet.reis -= paid
  delete doc.rescue
  return paid
}

/** Also run before map selection on login. A later opening never revives an earlier visit. */
export function settleFlood(doc: PlayerDoc, now: number) {
  const { x, y, mapId } = doc.location
  if (mapId === MAP_ID.brejo) {
    const distanceTiles = brejoDistance(Math.floor(x) - BREJO_PAD, Math.floor(y) - BREJO_PAD)
    const enteredAtMs = doc.brejoEnteredAt
    if (enteredAtMs === undefined || settleBrejoVisit({ enteredAtMs, distanceTiles }, now, marshDepth).rescued)
      return rescueAtClinic(doc)
  } else if (mapId === MAP_ID.river && doc.brejoEnteredAt !== undefined && onRiverStones(x, y)) {
    // Only who set out on the crossing drowns: a place saved before it existed may lie under it (RiverRoom.arrivalOf).
    const { near, far, count } = BREJO_CROSSING
    if (swamped(brejoTideAt(now), y, near, far, count) || now >= brejoTideAt(doc.brejoEnteredAt).closesAtMs)
      return rescueAtClinic(doc, true)
  }
}
