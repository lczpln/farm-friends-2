import { readFileSync } from 'node:fs'
import {
  gardenBica,
  gardenPiece,
  loadTiledMap,
  fieldZoneOrigin,
  GARDEN_START,
  PLACE_STEP_TILES,
  type TiledMap,
} from '@ff2/shared'
import { expect, it } from 'vitest'
import { moveCells } from './moveCells'

const map = loadTiledMap(
  JSON.parse(readFileSync(new URL('../../../../maps/farm.tmj', import.meta.url), 'utf8')) as TiledMap,
)
const origin = fieldZoneOrigin(map)!
const piece = gardenPiece(origin, GARDEN_START)
it.each([
  [0, 1],
  [1, 1],
  [2, 2],
  [3, 3],
])('marks the tier %i spout with the garden in hand, all the way to the tip', (tier, extension) => {
  const bica = gardenBica(map, origin, origin, tier)
  for (const at of [piece.position, { x: 17, y: 18 }]) {
    const garden = moveCells(piece, at)
    const spout = moveCells(piece, at, bica).slice(garden.length)
    const tip = Math.max(...spout.map(({ column }) => column)) * PLACE_STEP_TILES
    expect(Math.floor(tip)).toBe(at.x + extension)
  }
})
