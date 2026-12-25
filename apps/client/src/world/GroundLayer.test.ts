import { readFileSync } from 'node:fs'
import { Ground, GROUND_TERRAIN, GroundTileset, type GroundTilesetData, type MapPiece } from '@ff2/shared'
import type Phaser from 'phaser'
import { expect, it, vi } from 'vitest'
import { GroundLayer } from './GroundLayer'

vi.mock('./groundSeams', () => ({ closeTileSeams: () => {}, drawSharp: () => {} }))
vi.mock('./GroundBanks', () => ({ GroundBanks: class {} }))
vi.mock('./GroundFade', () => ({ GroundFade: class {} }))

const SIZE = 8
const LAND_TINT = 0xafd6cd
const SOIL_TINT = 0xffffff
const GARDEN = { u: 2, v: 2 }
const MOVED = { u: 5, v: 2 }

/** Phaser's tile layer as far as the ground uses it: putting a tile keeps the tint the cell had. */
function fakeScene() {
  const tiles = Array.from({ length: SIZE * SIZE }, (_, i) => ({
    x: i % SIZE,
    y: Math.floor(i / SIZE),
    index: 0,
    tint: SOIL_TINT,
  }))
  const tileAt = (u: number, v: number) => tiles[v * SIZE + u]!
  const layer = {
    setDepth: () => layer,
    putTileAt: (index: number, u: number, v: number) => Object.assign(tileAt(u, v), { index }),
    getTileAt: tileAt,
    forEachTile: (visit: (tile: (typeof tiles)[number]) => void) => tiles.forEach(visit),
  }
  const tileset = {
    firstgid: 1,
    image: { has: () => true },
    getTileTextureCoordinates: () => ({ x: 0, y: 0 }),
  }
  const image = { setAlpha: () => image }
  const scene = {
    textures: { get: () => ({}) },
    cache: { json: { get: () => ({}) } },
    make: { tilemap: () => ({ addTilesetImage: () => tileset, createLayer: () => layer }) },
    add: { image: () => image },
  }
  return { scene: scene as unknown as Phaser.Scene, tintAt: (u: number, v: number) => tileAt(u, v).tint }
}

it("keeps the biome's grass where the garden stood, while it is lifted and once it lands elsewhere", () => {
  const info = JSON.parse(
    readFileSync(new URL('../../public/assets/atelier/tiles/chao.json', import.meta.url), 'utf8'),
  ) as GroundTilesetData
  const ground = new Ground(new GroundTileset(info), SIZE, SIZE)
  ground.setCell(GARDEN.u, GARDEN.v, GROUND_TERRAIN.tilled)
  const { scene, tintAt } = fakeScene()
  const layer = new GroundLayer(scene, 'farm', ground, 'chao')
  layer.tintLand(LAND_TINT)
  expect(tintAt(GARDEN.u, GARDEN.v)).toBe(SOIL_TINT)

  const { u, v } = GARDEN
  const garden: MapPiece = {
    id: 1,
    piece: 'garden',
    position: { x: u, y: v },
    footprint: [
      { x: u, y: v },
      { x: u + 1, y: v },
      { x: u + 1, y: v + 1 },
      { x: u, y: v + 1 },
    ],
  }
  const group = { x: 0, y: 0, add: () => {} } as unknown as Phaser.GameObjects.Container
  const land = layer.liftGarden(group, garden)
  expect(tintAt(u, v)).toBe(LAND_TINT)

  // The prediction moves the soil in the model before the garden lands on the screen.
  ground.setCell(u, v, GROUND_TERRAIN.grass)
  ground.setCell(MOVED.u, MOVED.v, GROUND_TERRAIN.tilled)
  land()
  expect(tintAt(u, v)).toBe(LAND_TINT)
  expect(tintAt(MOVED.u, MOVED.v)).toBe(SOIL_TINT)
})
