import {
  addItem,
  countOf,
  decorationCandidate,
  FARM_REFUSAL,
  INTERIOR_MAP,
  MAP_ID,
  movePiece,
  placeDecoration,
  storeDecoration,
  roomCollision,
  machineStart,
  type GameMap,
} from '@ff2/shared'
import { beforeAll, expect, it } from 'vitest'
import { loadFarmWorlds, type FarmWorlds } from './farmWorld'
import { loadWorldMaps } from './worldMaps'
import { newLayoutFarm } from './farmLayoutFixture'

let worlds: FarmWorlds
let interior: GameMap
beforeAll(async () => {
  worlds = await loadFarmWorlds()
  interior = (await loadWorldMaps(worlds.byFile('farm').map)).bedroom
})
const spawn = { x: 2.5, y: 5.5 }
function inside() {
  const farm = newLayoutFarm(worlds, 'farm')
  farm.doc.location = { mapId: INTERIOR_MAP.house, ...spawn }
  addItem(farm.doc.inventory, 'moedor', 5)
  addItem(farm.doc.inventory, 'prensa', 2)
  return { ...farm, interior }
}
it('uses the nearest valid cell in front and keeps the machine in its own room after reload', () => {
  const farm = inside()
  const { doc } = farm
  const at = machineStart(farm, 'moedor', spawn, 'up-left')
  expect(at).toMatchObject({ x: 1.5, y: 5.5 })
  expect(placeDecoration(farm, 'moedor', at)).toBeNull()
  const piece = doc.layout.placed[0]!
  expect(piece.map).toBe(INTERIOR_MAP.house)
  const layout = JSON.parse(JSON.stringify(doc.layout))
  const ground = roomCollision(interior, farm.wilds.map!, layout)
  expect(ground.isBlockedAt(at.x, at.y)).toBe(true)
  expect(interior.collision.isBlockedAt(at.x, at.y)).toBe(false)
  const fallback = machineStart(farm, 'moedor', spawn, 'up-left')
  expect(fallback).not.toMatchObject({ x: at.x, y: at.y })
  expect(decorationCandidate(farm, 'moedor', fallback).refusal).toBeNull()
  expect(movePiece(farm, { placed: piece.id }, fallback)).toBeNull()
  doc.location.mapId = MAP_ID.farm
  expect(storeDecoration(farm, piece.id)).toBe(FARM_REFUSAL.notMovable)
  expect(movePiece(farm, { placed: piece.id }, { x: 20, y: 27 })).toBe(FARM_REFUSAL.notMovable)
  doc.location.mapId = INTERIOR_MAP.house
  expect(storeDecoration(farm, piece.id)).toBeNull()
  expect(countOf(doc.inventory, 'moedor')).toBe(5)
})
it('reserves the sill, entry, furniture, sleeper approach and occupied player tile', () => {
  const farm = inside()
  for (const y of [5.5, 6.5]) expect(placeDecoration(farm, 'moedor', { x: 2.5, y })).toBe(FARM_REFUSAL.nearGate)
  for (const at of [
    { x: 1.5, y: 1.5 },
    { x: 4.5, y: 3.5 },
    { x: 1.5, y: 6.5 },
  ])
    expect(placeDecoration(farm, 'moedor', at)).toBe(FARM_REFUSAL.spotTaken)
  expect(placeDecoration(farm, 'moedor', { x: 1.5, y: 2.5 })).toBe(FARM_REFUSAL.spotTaken)
  const at = { x: 3.5, y: 5.5 }
  expect(placeDecoration({ ...farm, occupants: [at] }, 'moedor', at)).toBe(FARM_REFUSAL.spotTaken)
  expect(placeDecoration(farm, 'banco', at)).toBe(FARM_REFUSAL.notMovable)
})
it('keeps both active and uncollected batches on their original machine', () => {
  const farm = inside()
  for (const frame of ['moedor', 'prensa'] as const) {
    expect(placeDecoration(farm, frame, { x: frame === 'moedor' ? 1.5 : 3.5, y: 5.5 })).toBeNull()
    const placed = farm.doc.layout.placed.at(-1)!
    const readyAt = farm.now + 1000
    if (frame === 'moedor') placed.grind = { readyAt }
    else placed.press = { milk: 'leite-vaca', tier: 1, startedAt: farm.now, readyAt }
    for (const now of [farm.now, readyAt]) {
      expect(movePiece({ ...farm, now }, { placed: placed.id }, { x: 3.5, y: 4.5 })).toBe('trabalhando')
      expect(storeDecoration({ ...farm, now }, placed.id)).toBe('trabalhando')
    }
  }
})
it('rejects the final machine when a wall of machines would cut the approach to the bed', () => {
  const farm = inside()
  addItem(farm.doc.inventory, 'moedor', 6)
  for (const x of [0.5, 1.5, 2.5, 3.5, 4.5]) expect(placeDecoration(farm, 'moedor', { x, y: 4.5 })).toBeNull()
  expect(placeDecoration(farm, 'moedor', { x: 5.5, y: 4.5 })).toBe(FARM_REFUSAL.cutsPath)
})
