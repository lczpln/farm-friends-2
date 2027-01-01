import {
  addItem,
  canPlaceHere,
  canTouchDecoration,
  INDOOR_DECORATIONS,
  placedMapPiece,
  COOP_SIZES,
  BARN_SIZES,
  barnStations,
  coopStations,
  checkPlace,
  roomPlaced,
  PLACE_REFUSAL,
  countOf,
  decorationCandidate,
  FARM_REFUSAL,
  INTERIOR_MAP,
  MAP_ID,
  movePiece,
  placeDecoration,
  storeDecoration,
  roomCollision,
  placementStart,
  type GameMap,
} from '@ff2/shared'
import { beforeAll, expect, it } from 'vitest'
import { loadFarmWorlds, type FarmWorlds } from './farmWorld'
import { loadWorldMaps } from './worldMaps'
import { newLayoutFarm } from './farmLayoutFixture'

let worlds: FarmWorlds
let interior: GameMap
let kitchen: GameMap
beforeAll(async () => {
  worlds = await loadFarmWorlds()
  const { houses } = await loadWorldMaps(worlds.byFile('farm').map)
  interior = houses['casa-quarto']
  kitchen = houses['casa-cozinha']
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
  const at = placementStart(farm, 'moedor', spawn, 'up-left')
  expect(at).toMatchObject({ x: 1.5, y: 5.5 })
  expect(placeDecoration(farm, 'moedor', at)).toBeNull()
  const piece = doc.layout.placed[0]!
  expect(piece.map).toBe(INTERIOR_MAP.house)
  const layout = JSON.parse(JSON.stringify(doc.layout))
  const ground = roomCollision(interior, farm.wilds.map!, layout)
  expect(ground.isBlockedAt(at.x, at.y)).toBe(true)
  expect(interior.collision.isBlockedAt(at.x, at.y)).toBe(false)
  const fallback = placementStart(farm, 'moedor', spawn, 'up-left')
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
    else placed.batch = { itemId: 'leite-vaca', tier: 1, startedAt: farm.now, readyAt }
    for (const now of [farm.now, readyAt]) {
      expect(movePiece({ ...farm, now }, { placed: placed.id }, { x: 3.5, y: 4.5 })).toBe('trabalhando')
      expect(storeDecoration({ ...farm, now }, placed.id)).toBe('trabalhando')
    }
  }
})
it('takes machines in the kitchen but never one that shuts off the stove (#803)', () => {
  const farm = { ...inside(), interior: kitchen }
  addItem(farm.doc.inventory, 'moedor', 6)
  expect(placeDecoration(inside(), 'moedor', { x: 9.5, y: 5.5 })).toBe(FARM_REFUSAL.spotTaken)
  expect(placeDecoration(farm, 'moedor', { x: 9.5, y: 5.5 })).toBeNull()
  expect(placeDecoration(farm, 'moedor', { x: 9.5, y: 0.5 })).toBe(FARM_REFUSAL.spotTaken)
  expect(placeDecoration(farm, 'moedor', { x: 7.5, y: 1.5 })).toBe(FARM_REFUSAL.cutsPath)
  for (const x of [6.5, 8.5, 9.5]) expect(placeDecoration(farm, 'moedor', { x, y: 1.5 })).toBeNull()
})
it('rejects the final machine when a wall of machines would cut the approach to the bed', () => {
  const farm = inside()
  addItem(farm.doc.inventory, 'moedor', 6)
  for (const x of [0.5, 1.5, 2.5, 3.5, 4.5]) expect(placeDecoration(farm, 'moedor', { x, y: 4.5 })).toBeNull()
  expect(placeDecoration(farm, 'moedor', { x: 5.5, y: 4.5 })).toBe(FARM_REFUSAL.cutsPath)
})

it.each(COOP_SIZES)('reserves every feeder, nest and the threshold in a coop of %i', async (size) => {
  const farm = inside()
  const room = (await loadWorldMaps(worlds.byFile('farm').map)).coops[size]
  farm.interior = room
  const { doc } = farm
  doc.location = { mapId: INTERIOR_MAP.coop, ...room.spawns.get('da-porta')! }
  const hens = Array.from({ length: size }, (_, i) => ({ id: i + 1 }))
  for (const { feeder, nest } of coopStations(size)) {
    for (const at of [feeder, nest]) expect(placeDecoration(farm, 'moedor', at)).toBe(FARM_REFUSAL.spotTaken)
  }
  for (const y of [doc.location.y, doc.location.y + 1])
    expect(placeDecoration(farm, 'moedor', { x: doc.location.x, y })).toBe(FARM_REFUSAL.nearGate)
  const feed = { type: 'alimentar', target: { coop: 1 } } as const
  const egg = { type: 'pegarOvo', hen: 1 } as const
  for (const cmd of [feed, egg]) {
    expect(checkPlace(room, doc.location, cmd, 0, undefined, undefined, hens)).toBe(PLACE_REFUSAL.tooFar)
    expect(checkPlace(room, { x: 1.5, y: 1.5 }, cmd, 0, undefined, undefined, hens)).toBeNull()
    expect(checkPlace(interior, { x: 1.5, y: 1.5 }, cmd, 0, undefined, undefined, hens)).toBe(PLACE_REFUSAL.tooFar)
  }
  const at = placementStart(farm, 'moedor', doc.location, 'up-left')
  expect(placeDecoration(farm, 'moedor', at)).toBeNull()
  const layout = JSON.parse(JSON.stringify(doc.layout))
  expect(roomCollision(room, farm.wilds.map!, layout).isBlockedAt(at.x, at.y)).toBe(true)
  expect(roomPlaced(farm.wilds.map!, layout)).toHaveLength(0)
  const machines = roomPlaced(farm.wilds.map!, layout, INTERIOR_MAP.coop)
  const cmd = { type: 'moer', item: 'milho', placed: machines[0]!.id } as const
  expect(checkPlace({ ...room, pieces: machines }, at, cmd)).toBeNull()
  expect(checkPlace(room, at, cmd)).toBe(PLACE_REFUSAL.tooFar)
  expect(storeDecoration(farm, cmd.placed)).toBeNull()
})

it('checks the silo and the selected grinder on the farm, even with a second grinder in reach', () => {
  const farm = inside()
  const pieces = ['silo', 'moedor', 'moedor'].map((piece, id) => ({
    piece,
    id,
    footprint: [],
    position: { x: id * 8, y: 1 },
  }))
  const yard = { ...farm.wilds.map!, pieces }
  const silo = { type: 'guardarNoSilo', portions: 3 } as const
  expect(checkPlace(yard, { x: 1, y: 1 }, silo)).toBeNull()
  expect(checkPlace(yard, { x: 8, y: 1 }, silo)).toBe(PLACE_REFUSAL.tooFar)
  const mill = { type: 'moer', item: 'capim', placed: 2 } as const
  expect(checkPlace(yard, { x: 8, y: 1 }, mill)).toBe(PLACE_REFUSAL.tooFar)
  expect(checkPlace(yard, { x: 16, y: 1 }, mill)).toBeNull()
})

it.each(BARN_SIZES)('keeps both door tiles, troughs and milking spots clear in a barn of %i', async (size) => {
  const farm = inside()
  const room = (await loadWorldMaps(worlds.byFile('farm').map)).barns[size]
  farm.interior = room
  const door = room.spawns.get('da-porta')!
  farm.doc.location = { mapId: INTERIOR_MAP.barn, ...door }
  for (const x of [door.x - 0.5, door.x + 0.5])
    for (const y of [door.y, door.y + 1]) expect(placeDecoration(farm, 'prensa', { x, y })).toBe(FARM_REFUSAL.nearGate)
  const stations = barnStations(size)
  for (const [stall, { feeder, approach }] of stations.entries()) {
    expect(placeDecoration(farm, 'prensa', feeder)).toBe(FARM_REFUSAL.spotTaken)
    expect(placeDecoration(farm, 'prensa', approach)).toBe(FARM_REFUSAL.cutsPath)
    const animals = [{ id: 42, stall }]
    for (const cmd of [
      { type: 'ordenhar', animal: 42 },
      { type: 'alimentar', target: { barn: 42 } },
    ] as const) {
      expect(checkPlace(room, approach, cmd, 0, undefined, undefined, [], animals)).toBeNull()
      expect(checkPlace(interior, approach, cmd, 0, undefined, undefined, [], animals)).toBe(PLACE_REFUSAL.tooFar)
      expect(checkPlace(room, { x: room.widthTiles - 0.5, y: door.y }, cmd, 0, undefined, undefined, [], animals)).toBe(
        PLACE_REFUSAL.tooFar,
      )
    }
  }
  const at = { x: 0.5, y: door.y }
  expect(placeDecoration(farm, 'prensa', at)).toBeNull()
  const layout = JSON.parse(JSON.stringify(farm.doc.layout))
  expect(roomCollision(room, farm.wilds.map!, layout).isBlockedAt(at.x, at.y)).toBe(true)
  expect(roomPlaced(farm.wilds.map!, layout, INTERIOR_MAP.coop)).toHaveLength(0)
  expect(roomPlaced(farm.wilds.map!, layout, INTERIOR_MAP.barn)).toHaveLength(1)
})

it('keeps within one square every decoration it lets indoors (#282)', () => {
  const farm = inside()
  for (const frame of INDOOR_DECORATIONS) {
    const { piece } = decorationCandidate(farm, frame, { x: 3.5, y: 5.5 })
    const placed = placedMapPiece(farm.wilds.map!, piece)
    expect(placed.footprint.length, frame).toBeGreaterThan(0)
    for (const axis of ['x', 'y'] as const) {
      const along = placed.footprint.map((point) => point[axis])
      expect(Math.max(...along) - Math.min(...along), frame).toBeLessThanOrEqual(1)
    }
  }
})

it('stands a small decoration in the house, blocks its tile and takes it back (#282)', () => {
  const farm = inside()
  const { doc } = farm
  addItem(doc.inventory, 'radio-de-pilha', 1)
  const at = { x: 3.5, y: 5.5 }
  expect(placeDecoration(farm, 'radio-de-pilha', at)).toBeNull()
  const { id } = doc.layout.placed[0]!
  expect(roomCollision(interior, farm.wilds.map!, doc.layout).isBlockedAt(at.x, at.y)).toBe(true)
  expect(canTouchDecoration(doc.layout, id, spawn, 0, INTERIOR_MAP.house)).toBe(true)
  expect(canTouchDecoration(doc.layout, id, spawn, 0)).toBe(false)
  expect(storeDecoration(farm, id)).toBeNull()
  expect(countOf(doc.inventory, 'radio-de-pilha')).toBe(1)
})

it('refuses big or tall decorations indoors, and any in the greenhouse (#282)', () => {
  for (const frame of ['banco', 'ipe-amarelo', 'casa-na-arvore'])
    expect(canPlaceHere(INTERIOR_MAP.house, frame), frame).toBe(false)
  expect(canPlaceHere(INTERIOR_MAP.estufa, 'radio-de-pilha')).toBe(false)
})
