import { CollisionGrid } from '../collision/CollisionGrid'
import { ZONE_KIND } from '../constants/reach'
import { vec2 } from '../iso/vector'
import type { GameMap, MapDoor, MapZone } from '../maps/GameMap'
import { MAP_ID } from '../maps/mapIds'
import { BREJO_ENTRANCE, BREJO_EXIT, BREJO_DECK, brejoDistance, isBrejoDeck } from './deck'
import { brejoFront, isBrejoFlooded, type BrejoTide } from './tide'

// The dock ends at (4,4) and (4,5). Only the two stumps (#) block the low bank.
export const grove = ['....', '.++.', '+++.', '+++#', '++++', '++++', '.#..'] as const
export const inGrove = (u: number, v: number) => (grove[v]?.[u] ?? '.') !== '.'
export const clearing = (u: number, v: number) => grove[v]?.[u] === '+'
export const marshDepth = Math.max(
  ...grove.flatMap((row, v) => [...row].map((_, u) => (clearing(u, v) ? brejoDistance(u, v) : 0))),
)

// The first minute still leaves every playable tile dry. The water first takes the grassy rim.
export function tideFront(tide: BrejoTide) {
  return brejoFront(tide, marshDepth)
}
const clamp = (x: number) => Math.max(0, Math.min(1, x))
// During the last fifteen seconds the stones go under from the dark edge towards the safe bank.
// Every stone gets three seconds under the waterline, overlapping the next. The last is gone at closure.
export const closingSeconds = 15
/** Stop new arrivals once the landing is flooded. Those already on the boards may retreat until overtaken. */
export const riverOpen = (tide: BrejoTide) => !covered(tide, BREJO_ENTRANCE.x, BREJO_ENTRANCE.y)
export function elevation(tide: BrejoTide, index: number, count: number) {
  const order = index / (count - 1)
  const exposure = clamp((tide.dryFraction - 0.72 * order) / 0.28)
  if (tide.phase !== 'rising') return exposure
  const seconds = tide.dryFraction * 600
  const crown = 0.76 + 0.08 * clamp(seconds / (30 + order * 60)) + 0.16 * exposure
  return crown * clamp((seconds - order * (closingSeconds - 3)) / 3)
}

export function swamped(tide: BrejoTide, v: number, near: number, far: number, count: number) {
  if (v >= near || v < far || count < 2) return false
  const index = Math.min(count - 1, Math.floor((count * (near - v)) / (near - far)))
  // The visible surface passes under the foot (the middle of the frame) at 67% elevation.
  return !tide.canEnter || elevation(tide, index, count) <= 0.67
}

export const BREJO_PAD = 13
const pad = BREJO_PAD
export const riverGate = vec2(9.5, 1.5)
export const BREJO_CROSSING = { near: 9.328125, far: 1.03125, count: 9, halfWidth: 0.5 } as const
/** On the stones themselves, where the flood catches a farmer. The grass on either side of them is always dry. */
export const onRiverStones = (x: number, y: number) =>
  Math.abs(x - riverGate.x) < BREJO_CROSSING.halfWidth && y < BREJO_CROSSING.near
// The solid bank starts partway through the final cell. Keep the crossing
// collision until the whole footprint has had room to reach dry ground.
const crossingEnd = Math.ceil(BREJO_CROSSING.near)
/** A little wider than the stones: whoever stands half on the bank as the water closes may still step back to it. */
export const onRiverCrossing = (x: number, y: number) => Math.abs(x - riverGate.x) < 0.75 && y < crossingEnd

export const riverDoor: MapDoor = {
  name: 'brejo',
  targetMap: MAP_ID.brejo,
  targetSpawn: 'entrada',
  area: [vec2(9, 1), vec2(10, 1), vec2(10, 2), vec2(9, 2)],
}
const edge = BREJO_EXIT.y
export const marshGate = vec2(pad + BREJO_EXIT.x + 0.5, pad + edge + 0.5)
export const exitBoard = (u: number, v: number) => u === BREJO_EXIT.x && v > BREJO_ENTRANCE.y && v <= edge
export const marshDoor: MapDoor = {
  name: 'rio',
  targetMap: MAP_ID.river,
  targetSpawn: 'rio',
  area: [
    [0, 0],
    [1, 0],
    [1, 1],
    [0, 1],
  ].map(([u, v]) => vec2(pad + BREJO_EXIT.x + u!, pad + edge + v!)),
}

export const covered = (tide: BrejoTide, u: number, v: number) => isBrejoFlooded(tide, brejoDistance(u, v), marshDepth)

const size = BREJO_DECK.length + 2 * pad

function block(grid: CollisionGrid, x: number, y: number, width: number, height: number) {
  grid.blockPolygon([vec2(x, y), vec2(x + width, y), vec2(x + width, y + height), vec2(x, y + height)])
}

export function deckGrid(tide: BrejoTide) {
  const grid = new CollisionGrid(size, size)
  block(grid, 0, 0, size, pad)
  block(grid, 0, size - pad, size, pad)
  block(grid, 0, pad, pad, size - 2 * pad)
  block(grid, size - pad, pad, pad, size - 2 * pad)
  BREJO_DECK.forEach((row, v) => {
    for (let u = 0; u < row.length; u++) {
      const walkable = exitBoard(u, v) || isBrejoDeck(u, v) || clearing(u, v)
      if (!walkable || covered(tide, u, v)) block(grid, u + pad, v + pad, 1, 1)
    }
  })
  return grid
}

// The same water polygons feed Interactions, isNearWater, and the native fishing stand search.
// Merge adjacent water tiles into strips. A collision is not evidence of water (stumps and the map cut).
export function marshZones(): MapZone[] {
  const zones: MapZone[] = []
  for (let y = 0; y < pad + edge; y++) {
    const water = (x: number) =>
      !isBrejoDeck(x - pad, y - pad) && !inGrove(x - pad, y - pad) && !exitBoard(x - pad, y - pad)
    for (let x = 0; x < size;) {
      if (!water(x)) {
        x++
        continue
      }
      const start = x++
      while (x < size && water(x)) x++
      zones.push({
        name: 'agua-' + start + '-' + y,
        kind: ZONE_KIND.water,
        area: [vec2(start, y), vec2(x, y), vec2(x, y + 1), vec2(start, y + 1)],
      })
    }
  }
  return zones
}

// Keep the original scenery and fishing banks. The crossing is one tile wide.
export function riverGrid(map: GameMap, open: boolean) {
  if (!open) return map.collision
  const grid = new CollisionGrid(map.widthTiles, map.heightTiles)
  grid.copyFrom(map.collision)
  grid.openColumn(Math.floor(riverGate.x), Math.floor(riverGate.y), crossingEnd)
  return grid
}

export function brejoMap(tide: BrejoTide): GameMap {
  return {
    widthTiles: size,
    heightTiles: pad + edge + 1,
    collision: deckGrid(tide),
    pieces: [],
    doors: [marshDoor],
    zones: marshZones(),
    blockers: [],
    spawns: new Map([['entrada', marshGate]]),
  }
}
export function connectRiver(map: GameMap) {
  // The old far bank is under water now. Keep the original near bank and its precise piece footprints.
  block(map.collision, 0, 0, map.widthTiles, 7)
  block(map.collision, 9, 9, 1, BREJO_CROSSING.near - 9)
  map.zones.push({
    name: 'agua-brejo',
    kind: ZONE_KIND.water,
    area: [vec2(0, 0), vec2(map.widthTiles, 0), vec2(map.widthTiles, 7), vec2(0, 7)],
  })
  map.doors.push(riverDoor)
  map.spawns = new Map([...map.spawns, [marshDoor.targetSpawn, riverGate]])
}
export const bedside = vec2(1.65, 2.85)
/** The stretcher's piece. */
export const CLINIC_BED = 'clinica-maca'
export const doctorAt = vec2(2.32, 1.5)

// Only the room's dimensions and door are borrowed. The furnishings and walkable space are the clinic's own.
export function clinicMap(): GameMap {
  const map: GameMap = {
    widthTiles: 6,
    heightTiles: 7,
    collision: new CollisionGrid(6, 7),
    pieces: [],
    zones: [],
    blockers: [],
    spawns: new Map([['entrada', vec2(2.5, 5.5)]]),
    doors: [],
  }
  map.doors.push({
    name: 'vila',
    targetMap: MAP_ID.village,
    targetSpawn: 'da-clinica',
    area: [vec2(2, 6), vec2(3, 6), vec2(3, 7), vec2(2, 7)],
  })

  function area(u: number, v: number, w: number, h: number) {
    return [vec2(u, v), vec2(u + w, v), vec2(u + w, v + h), vec2(u, v + h)]
  }
  map.collision.blockPolygon(area(0, 6, 2, 1))
  map.collision.blockPolygon(area(3, 6, 3, 1))
  for (const [piece, x, y, w, h] of [
    ['clinica-assoalho', 3, 3, 0, 0],
    ['clinica-parede', 3, 3, 0, 0],
    ['quarto-soleira', 2.5, 6.5, 0, 0],
    [CLINIC_BED, 1.1, 2, 1.7, 0.9],
    ['clinica-armario', 0.78, 0.45, 1.2, 0.65],
    ['clinica-pia', 3.14, 0.5, 1.8, 0.8],
    ['clinica-mesa', 4.62, 3.63, 0.87, 1.89],
    ['clinica-cadeira', 5.44, 3.54, 0.65, 0.66],
    ['clinica-cadeira-paciente', 3.68, 3.47, 0.65, 0.66],
  ] as const) {
    const footprint = w ? area(x - w / 2, y - h / 2, w, h) : []
    if (footprint.length) map.collision.blockPolygon(footprint)
    map.pieces.push({ piece, position: vec2(x, y), footprint, id: map.pieces.length + 1 })
  }
  return map
}
export function placeClinic(map: GameMap) {
  const position = vec2(42.25, 40)
  const { x, y } = position
  const halfWidth = 1.55,
    halfDepth = 1.6
  const footprint = [
    vec2(x - halfWidth, y - halfDepth),
    vec2(x + halfWidth, y - halfDepth),
    vec2(x + halfWidth, y + halfDepth),
    vec2(x - halfWidth, y + halfDepth),
  ]
  map.collision.blockPolygon(footprint)
  map.pieces.push({
    id: Math.max(...map.pieces.map((p) => p.id)) + 1,
    piece: 'clinica-wilso',
    position,
    footprint,
    scenery: true,
  })

  map.spawns = new Map([...map.spawns, ['da-clinica', vec2(42.5, 42.5)]])
  map.doors.push({
    name: 'clinica-wilso',
    targetMap: MAP_ID.clinic,
    targetSpawn: 'entrada',
    area: [vec2(42, 42), vec2(43, 42), vec2(43, 43), vec2(42, 43)],
  })
}
