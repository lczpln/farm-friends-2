import { it, expect } from 'vitest'
import { defaultStarterLook } from '../account'
import { createPlayerDoc } from '../player/createPlayerDoc'
import { MAP_ID } from '../maps/mapIds'
import { DAY_MS, HOUR_MS } from '../constants/time'
import { upgradePlayerDoc } from '../player/upgradePlayerDoc'
import { payRescue, rescueAtClinic, settleFlood } from './rescue'
import { bedside, clinicMap } from './maps'
import { gatherBrejo } from './gather'
const now = Date.parse('2026-12-28T12:00:00-03:00')
function farmer() {
  const doc = createPlayerDoc({
    id: 'bia',
    look: defaultStarterLook('mulher'),
    farm: { name: 'Sitio', biome: 'campo', world: { x: 2, y: 5 } },
    spawn: { mapId: MAP_ID.brejo, x: 15.5, y: 18.5 },
    now,
  })
  doc.brejoEnteredAt = now
  return doc
}
it.each([
  [0, 0],
  [199, 0],
  [200, 200],
  [1250, 200],
])('clinic settles once with %i réis', (balance, charge) => {
  const doc = farmer()
  doc.wallet.reis = balance!
  doc.inventory = Array.from({ length: 20 }, () => ({ itemId: 'argila', qty: 99, quality: 0 }))
  const before = JSON.parse(JSON.stringify(doc))
  expect(rescueAtClinic(doc)).toEqual({ charge, pending: true })
  expect(rescueAtClinic(doc)).toBeUndefined()
  expect(doc.wallet.reis).toBe(balance)
  expect(payRescue(doc)).toBe(charge)
  expect(payRescue(doc)).toBe(0)
  expect(doc.wallet.reis).toBe(balance! - charge!)
  expect(doc.location).toEqual({ mapId: MAP_ID.clinic, ...bedside })
  expect(clinicMap().collision.isBlockedAt(bedside.x, bedside.y)).toBe(false)
  expect(doc.inventory).toEqual(before.inventory)
  expect(doc.progress).toEqual(before.progress)
})
it.each([3 * HOUR_MS, 7 * HOUR_MS, 5 * DAY_MS])('resolves the original visit across %i ms offline', (elapsed) => {
  const doc = farmer()
  expect(settleFlood(doc, now)).toBeUndefined()
  expect(settleFlood(doc, now + elapsed)).toBeDefined()
  expect(settleFlood(doc, now + elapsed)).toBeUndefined()
})
it('keeps independent 48 hour gathering times even after reload', () => {
  const a = farmer(),
    b = farmer()
  expect(gatherBrejo(a, 1, now, false)).toBeUndefined()
  expect(a.inventory.at(-1)).toMatchObject({ itemId: 'larvas', qty: 4 })
  expect(gatherBrejo(b, 1, now, false)).toBeUndefined()
  expect(gatherBrejo(JSON.parse(JSON.stringify(a)), 1, now + DAY_MS, true)).toBeTruthy()
  expect(gatherBrejo(a, 1, now + 2 * DAY_MS, true)).toBeUndefined()
  expect(gatherBrejo(a, 4, now, false)).toBeTruthy()
  expect(gatherBrejo(a, 4, now, true)).toBeUndefined()
})

it('does not spend energy or start a cooldown if a harvest cannot fit', () => {
  const doc = farmer()
  doc.inventory = Array.from({ length: 20 }, () => ({ itemId: 'argila', qty: 99, quality: 0 }))
  const before = JSON.stringify(doc)
  expect(gatherBrejo(doc, 1, now, false)).toBe('bag-full')
  expect(JSON.stringify(doc)).toEqual(before)
})

it('does not charge a v43 receipt that was paid when the flood hit', () => {
  const doc = upgradePlayerDoc({
    ...farmer(),
    v: 43,
    location: { mapId: MAP_ID.clinic, ...bedside },
    rescue: { charge: 200 },
    wallet: { reis: 500 },
  })
  expect(payRescue(doc)).toBe(0)
  expect(doc.wallet.reis).toBe(500)
  expect(doc.rescue).toBeUndefined()
})

it.each([
  [199, 500],
  [500, 199],
])('waives the whole bill if funds are short at rescue or payment', (before, after) => {
  const doc = farmer()
  doc.wallet.reis = before!
  rescueAtClinic(doc)
  doc.wallet.reis = after!
  expect(payRescue(doc)).toBe(0)
  expect(doc.wallet.reis).toBe(after)
})
