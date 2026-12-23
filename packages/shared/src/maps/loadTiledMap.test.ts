import { describe, expect, it } from 'vitest'
import { atDensity as px } from '../constants/world'
import { loadTiledMap, MapFormatError } from './loadTiledMap'
import type { TiledMap, TiledObject } from './tiled'

const object = (overrides: Partial<TiledObject>): TiledObject => ({
  id: 1,
  name: '',
  x: 0,
  y: 0,
  width: 0,
  height: 0,
  ...overrides,
})

/** Sizes below are in density-1 art px (px()). A pieces tileset like atelier's: the well, 40x40 image, foot at its bottom middle, a 2x1-tile footprint. */
const PIECES_TILESET = {
  firstgid: 10,
  name: 'pecas',
  objectalignment: 'bottom',
  tiles: [
    {
      id: 3,
      imagewidth: px(40),
      imageheight: px(40),
      properties: [{ name: 'frame', type: 'string', value: 'poco' }],
      objectgroup: {
        // Screen offsets from the foot of the ground diamond u in [-1, 1], v in [-0.5, 0.5].
        objects: [
          object({
            id: 1,
            x: px(20),
            y: px(40),
            polygon: [
              { x: px(-8), y: px(-12) },
              { x: px(24), y: px(4) },
              { x: px(8), y: px(12) },
              { x: px(-24), y: px(-4) },
            ],
          }),
        ],
      },
    },
  ],
}

function tiledMap(objects: Partial<Record<string, TiledObject[]>>): TiledMap {
  return {
    tilesets: [PIECES_TILESET],
    orientation: 'isometric',
    width: 10,
    height: 8,
    tilewidth: px(32),
    tileheight: px(16),
    layers: [
      { type: 'tilelayer', name: 'ground', width: 10, height: 8, data: new Array(80).fill(1) },
      ...Object.entries(objects).map(([name, list]) => ({ type: 'objectgroup' as const, name, objects: list ?? [] })),
    ],
  }
}

describe('loadTiledMap', () => {
  it('reads pieces, spawns, zones, doors and collision in tile units', () => {
    const map = loadTiledMap(
      tiledMap({
        pieces: [object({ id: 2, x: px(48), y: px(32), gid: 13 })],
        spawns: [object({ id: 3, name: 'start', x: px(16), y: px(16), point: true })],
        zones: [object({ id: 4, name: 'plot-1', x: px(0), y: px(0), width: px(32), height: px(32), properties: [{ name: 'kind', type: 'string', value: 'plot' }] })],
        doors: [object({ id: 5, name: 'gate', x: px(0), y: px(112), width: px(16), height: px(16), properties: [{ name: 'map', type: 'string', value: 'town' }] })],
        collision: [object({ id: 6, x: px(64), y: px(64), polygon: [{ x: px(0), y: px(0) }, { x: px(32), y: px(0) }, { x: px(32), y: px(32) }, { x: px(0), y: px(32) }] })],
      }),
    )
    expect(map.widthTiles).toBe(10)
    expect(map.pieces).toMatchObject([{ id: 2, piece: 'poco', position: { x: 3, y: 2 } }])
    expect(map.spawns.get('start')).toEqual({ x: 1, y: 1 })
    expect(map.zones[0]?.kind).toBe('plot')
    expect(map.doors[0]).toMatchObject({ targetMap: 'town', targetSpawn: 'start' })
    expect(map.collision.isBlockedAt(5, 5)).toBe(true)
    expect(map.collision.isBlockedAt(7, 7)).toBe(false)
  })

  it("blocks each piece's footprint around its foot", () => {
    const map = loadTiledMap(
      tiledMap({
        pieces: [object({ id: 2, x: px(48), y: px(32), gid: 13 })],
        spawns: [object({ id: 3, name: 'start', x: px(16), y: px(16), point: true })],
      }),
    )
    // Foot at (3, 2); the footprint spans u 2..4, v 1.5..2.5.
    expect(map.collision.isBlockedAt(2.4, 2)).toBe(true)
    expect(map.collision.isBlockedAt(3.6, 2.2)).toBe(true)
    expect(map.collision.isBlockedAt(3, 2.9)).toBe(false)
    expect(map.collision.isBlockedAt(4.4, 2)).toBe(false)
    // The piece keeps its footprint on the map, for checks such as nothing standing on a spawn.
    const us = map.pieces[0]!.footprint.map((point) => point.x)
    const vs = map.pieces[0]!.footprint.map((point) => point.y)
    expect([Math.min(...us), Math.max(...us), Math.min(...vs), Math.max(...vs)]).toEqual([2, 4, 1.5, 2.5])
  })

  it('reads the scenery flag per placement without dropping physical collision', () => {
    const map = loadTiledMap(
      tiledMap({
        pieces: [
          object({ id: 2, x: px(48), y: px(32), gid: 13 }),
          object({
            id: 3,
            x: px(112),
            y: px(32),
            gid: 13,
            properties: [{ name: 'scenery', type: 'bool', value: true }],
          }),
        ],
        spawns: [object({ id: 4, name: 'start', x: px(16), y: px(16), point: true })],
      }),
    )
    expect(map.pieces[0]!.scenery).toBeUndefined()
    expect(map.pieces[1]!.scenery).toBe(true)
    expect(map.collision.isBlockedAt(3, 2)).toBe(true)
    expect(map.collision.isBlockedAt(7, 2)).toBe(true)
  })

  it('lists every problem of a broken map at once', () => {
    const broken = { ...tiledMap({ pieces: [object({ id: 9 })] }), orientation: 'orthogonal' }
    try {
      loadTiledMap(broken)
      expect.unreachable()
    } catch (error) {
      expect(error).toBeInstanceOf(MapFormatError)
      const problems = (error as MapFormatError).problems.join('\n')
      expect(problems).toMatch(/orthogonal/)
      expect(problems).toMatch(/piece object 9 is not a tile/)
      expect(problems).toMatch(/no spawn named "start"/)
    }
  })
})
