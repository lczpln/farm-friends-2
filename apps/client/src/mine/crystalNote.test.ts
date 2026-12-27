import { readFileSync } from 'node:fs'
import { crystalOf, loadTiledMap, mineMapFileOfFloor, type TiledMap } from '@ff2/shared'
import { describe, expect, it } from 'vitest'
import { crystalNotes } from './crystalNote'

const piecesOfFloor = (floor: number) => {
  const url = new URL(`../../../../maps/${mineMapFileOfFloor(floor)}.tmj`, import.meta.url)
  return loadTiledMap(JSON.parse(readFileSync(url, 'utf8')) as TiledMap).pieces
}

describe("the mine's crystals", () => {
  it.each([
    [16, 'amethyst'],
    [21, 'topaz'],
    [26, 'diamond'],
  ])('grow on floor %i as %s, and neighbours never share a note', (floor, gem) => {
    const pieces = piecesOfFloor(floor)
    const crystals = pieces.filter((piece) => crystalOf(piece))
    expect(new Set(crystals.map((piece) => crystalOf(piece)!.gem))).toEqual(new Set([gem]))
    const across = [...crystals].sort((a, b) => a.position.x - a.position.y - (b.position.x - b.position.y))
    const notes = crystalNotes(pieces)
    across.slice(1).forEach((piece, i) => expect(notes.get(piece.id)).not.toBe(notes.get(across[i]!.id)))
  })
})
