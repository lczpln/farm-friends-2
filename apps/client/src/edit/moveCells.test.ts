import { readFileSync } from 'node:fs'
import { gardenBica, gardenPiece, loadTiledMap, fieldZoneOrigin, GARDEN_START, type TiledMap } from '@ff2/shared'
import { expect, it } from 'vitest'
import { moveCells } from './moveCells'

const map = loadTiledMap(
  JSON.parse(readFileSync(new URL('../../../../maps/farm.tmj', import.meta.url), 'utf8')) as TiledMap,
)
const origin = fieldZoneOrigin(map)!
const piece = gardenPiece(origin, GARDEN_START)
it.each([
  [0, 9, 1],
  [1, 6, 1],
  [2, 8, 2],
  [3, 10, 3],
])('moves the tier %i spout marks with the garden all the way to the tip', (tier, count, extension) => {
  const bica = gardenBica(map, origin, origin, tier)
  for (const at of [piece.position, { x: 17, y: 18 }]) {
    const cells = moveCells(piece, at, bica)
    expect(cells).toHaveLength(moveCells(piece, at).length + count)
    expect(cells).toContainEqual({ u: at.x + extension, v: at.y - 2 })
    expect(cells).not.toContainEqual({ u: at.x + extension + 1, v: at.y - 2 })
  }
})
