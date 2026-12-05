import { describe, expect, it } from 'vitest'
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

/** A pieces tileset like atelier's: the well, 40x40 image, foot at its bottom middle, a 2x1-tile footprint. */
const PIECES_TILESET = {
  firstgid: 10,
  name: 'pecas',
  objectalignment: 'bottom',
  tiles: [
    {
      id: 3,
      imagewidth: 40,
      imageheight: 40,
      properties: [{ name: 'frame', type: 'string', value: 'poco' }],
      objectgroup: {
        // Screen offsets from the foot of the ground diamond u in [-1, 1], v in [-0.5, 0.5].
        objects: [
          object({
            id: 1,
            x: 20,
            y: 40,
            polygon: [
              { x: -8, y: -12 },
              { x: 24, y: 4 },
              { x: 8, y: 12 },
              { x: -24, y: -4 },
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
    tilewidth: 32,
    tileheight: 16,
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
        pieces: [object({ id: 2, x: 48, y: 32, gid: 13 })],
        spawns: [object({ id: 3, name: 'start', x: 16, y: 16, point: true })],
        zones: [object({ id: 4, name: 'plot-1', x: 0, y: 0, width: 32, height: 32, properties: [{ name: 'kind', type: 'string', value: 'plot' }] })],
        doors: [object({ id: 5, name: 'gate', x: 0, y: 112, width: 16, height: 16, properties: [{ name: 'map', type: 'string', value: 'town' }] })],
        collision: [object({ id: 6, x: 64, y: 64, polygon: [{ x: 0, y: 0 }, { x: 32, y: 0 }, { x: 32, y: 32 }, { x: 0, y: 32 }] })],
      }),
    )
    expect(map.widthTiles).toBe(10)
    expect(map.pieces).toEqual([{ id: 2, piece: 'poco', position: { x: 3, y: 2 } }])
    expect(map.spawns.get('start')).toEqual({ x: 1, y: 1 })
    expect(map.zones[0]?.kind).toBe('plot')
    expect(map.doors[0]).toMatchObject({ targetMap: 'town', targetSpawn: 'start' })
    expect(map.collision.isBlockedAt(5, 5)).toBe(true)
    expect(map.collision.isBlockedAt(7, 7)).toBe(false)
  })

  it("blocks each piece's footprint around its foot", () => {
    const map = loadTiledMap(
      tiledMap({
        pieces: [object({ id: 2, x: 48, y: 32, gid: 13 })],
        spawns: [object({ id: 3, name: 'start', x: 16, y: 16, point: true })],
      }),
    )
    // Foot at (3, 2); the footprint spans u 2..4, v 1.5..2.5.
    expect(map.collision.isBlockedAt(2.4, 2)).toBe(true)
    expect(map.collision.isBlockedAt(3.6, 2.2)).toBe(true)
    expect(map.collision.isBlockedAt(3, 2.9)).toBe(false)
    expect(map.collision.isBlockedAt(4.4, 2)).toBe(false)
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
