import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import {
  placeClinic,
  doesPolygonOverlapRect,
  findPath,
  findPathBeside,
  loadTiledMap,
  orderBoardOf,
  vec2,
  type TiledMap,
} from '@ff2/shared'
import { expect, it } from 'vitest'

const village = () =>
  loadTiledMap(JSON.parse(readFileSync(resolve(process.cwd(), 'maps/vila.tmj'), 'utf8')) as TiledMap)

it('keeps the gate, road and route from the village street to the steps clear', () => {
  const map = village()
  const board = orderBoardOf(map)!
  const gate = map.spawns.get('start')!
  const street = vec2(39, 42.2)
  const steps = vec2(42.25, 42.2)
  const lane = findPath(map.collision, gate, vec2(39, 36))
  placeClinic(map)
  expect(map.collision.isBlockedAt(42.25, 40)).toBe(true)
  expect(map.collision.isBlockedAt(33.8, 38.55)).toBe(false)
  expect(findPath(map.collision, gate, vec2(39, 36))).toEqual(lane)
  expect(findPath(map.collision, gate, steps).at(-1)).toEqual(steps)
  expect(findPath(map.collision, steps, gate).at(-1)).toEqual(gate)
  expect(findPath(map.collision, street, steps)).toEqual([steps])
  expect(findPath(map.collision, steps, street)).toEqual([street])
  const cell = vec2(42.5, 42.5)
  expect(findPath(map.collision, street, cell)).toEqual([cell])
  expect(orderBoardOf(map)).toBe(board)
  expect(findPathBeside(map.collision, steps, board)).toBeDefined()
  const carpentry = map.spawns.get('npc-cedinho-posto')!
  expect(findPath(map.collision, steps, carpentry).at(-1)).toEqual(carpentry)
})

it('lets a farmer walk on the grass all round the clinic, to the edge of the map', () => {
  const map = village()
  placeClinic(map)
  const steps = vec2(42.25, 42.2)
  const beforeTheDoor = vec2(42.5, 45)
  const byTheRightWall = vec2(44.5, 40)
  const behindIt = vec2(44.5, 36.5)
  const besideTheRoad = vec2(41.5, 48)
  const frontCorner = vec2(52, 53)
  for (const spot of [beforeTheDoor, byTheRightWall, behindIt, besideTheRoad, frontCorner]) {
    expect(findPath(map.collision, steps, spot).at(-1)).toEqual(spot)
  }
})

it("lets a farmer walk on the grass round the village's sign, to the edge of the map", () => {
  const map = village()
  const road = vec2(39, 46)
  const beforeTheSign = vec2(36.6, 47)
  const behindIt = vec2(36, 44.3)
  const frontEdge = vec2(30, 53)
  for (const spot of [beforeTheSign, behindIt, frontEdge]) {
    expect(findPath(map.collision, road, spot).at(-1)).toEqual(spot)
  }
})

it('leaves every NPC spawn and its routes to work and to the market clear', () => {
  const map = village()
  placeClinic(map)
  for (const [name, home] of map.spawns) {
    if (!name.endsWith('-casa')) continue
    const work = map.spawns.get(name.replace('-casa', '-posto'))!
    expect(findPath(map.collision, home, work).at(-1), name).toEqual(work)
    const square = map.spawns.get('passeio-1')!
    expect(findPath(map.collision, work, square).at(-1), name).toEqual(square)
  }
})

it('keeps the village and its border intact without overlapping any other piece', () => {
  const map = village()
  const before = structuredClone(map.pieces)
  placeClinic(map)
  const clinic = map.pieces.at(-1)!
  expect(clinic.piece).toBe('clinica-wilso')
  expect(map.pieces.slice(0, -1)).toEqual(before)
  const min = clinic.footprint[0]!
  const max = clinic.footprint[2]!
  expect(before.filter((piece) => doesPolygonOverlapRect(piece.footprint, min.x, min.y, max.x, max.y))).toEqual([])
})
