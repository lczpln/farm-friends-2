import {
  BREJO_DECK,
  BREJO_PAD as pad,
  Ground,
  GroundTileset,
  GROUND_TERRAIN,
  loadTiledMap,
  MAP_ID,
  readGround,
  TILE_HEIGHT,
  tileToWorld,
  vec2,
  brejoMap,
  clinicMap,
  connectRiver,
  type BrejoTide,
  type GroundTilesetData,
  type TiledMap,
} from '@ff2/shared'
import type Phaser from 'phaser'
import { GROUND_TILESET_INFO_KEY, farmMapKey } from '../../constants/assets'
import { WATER_KINDS, WATER_TONES, type WaterKind } from '../../constants/water'
import type { GroundLayer } from '../GroundLayer'
import { WATER_MAP, type WaterMap } from '../water/waterMap'
export { pad }
export { riverGate, marshGate, covered, exitBoard } from '@ff2/shared'
export type Place = 'rio' | 'brejo' | 'clinica'
export const marshWater: WaterKind = {
  ...WATER_KINDS.bowl,
  tones: { ...WATER_TONES, day: [0x133f3a, 0x154944, 0x1b574d, 0x226353, 0x367963, 0x599574, 0x8dbd90, 0xc1d9ac] },
}
export const deckRise = 6

export const centre = (u: number, v: number) => vec2(pad + u + 0.5, pad + v + 0.5)
export const screen = (u: number, v: number) => tileToWorld(u, v, vec2())
export const cell = (u: number, v: number) => screen(pad + u + 0.5, pad + v + 0.5)

// AmbientLife places little groups of night fireflies along the edges of the planks.
export const fireflyBank = BREJO_DECK.flatMap((row, v) => [...row].flatMap((ch, u) => (ch === '#' ? [cell(u, v)] : [])))
export const edge = BREJO_DECK.length - 1
// GroundLayer's front threshold projects one tile beyond the cut. Apply the same cut to the
// painted-water mask. The river's opposite edge remains perfectly straight, without a projecting tile.
export function cutThreshold(layer: GroundLayer, marsh = false) {
  const row = marsh ? pad + edge : 0
  const doorX = marsh ? pad + 15 : -1
  const removed = Array.from({ length: layer.ground.width }, (_, u) => ({ u, v: row })).filter(({ u }) => u !== doorX)
  layer.leaveOut(removed)
  // The native agua side includes a blue lip. Tuck it under the green surface.
  if (marsh) for (const side of layer.bankImages) side.y -= 4
  return (water: WaterMap) => {
    for (const { u, v } of removed) {
      const origin = screen(u, v)
      for (let y = 0; y < TILE_HEIGHT; y++) {
        const half = 2 * Math.min(y + 1, TILE_HEIGHT - y)
        const start = ((origin.y + y - water.y) * water.width + origin.x - water.x - half) * WATER_MAP.bytes
        for (let i = 0; i < half * 2; i++) water.data[start + i * WATER_MAP.bytes + WATER_MAP.shore] = 0
      }
    }
    return water
  }
}

export function landscape(scene: Phaser.Scene, place: Place, tide: BrejoTide) {
  const tiles = new GroundTileset(scene.cache.json.get(GROUND_TILESET_INFO_KEY) as GroundTilesetData)
  const key = place === 'clinica' ? farmMapKey('casa-quarto') : MAP_ID.river
  const source = scene.cache.tilemap.get(key)
  const tiled = source.data as TiledMap
  if (place === 'clinica') return { key, map: clinicMap(), ground: readGround(tiled, tiles, []) }
  if (place === 'rio') {
    const ground = readGround(tiled, tiles, [])
    const map = loadTiledMap(tiled)
    connectRiver(map)
    for (let y = 0; y <= 6; y++) for (let x = 0; x < ground.width; x++) ground.setCell(x, y, GROUND_TERRAIN.water)
    map.pieces = map.pieces.filter((piece) => piece.position.y >= 8)
    return { key, map, ground }
  }
  const map = brejoMap(tide)
  const { widthTiles: size, heightTiles: height } = map
  const marshKey = MAP_ID.brejo
  if (!scene.cache.tilemap.exists(marshKey)) {
    const layers = tiled.layers
      .filter((l) => l.type === 'tilelayer')
      .map((layer) => ({ ...layer, width: size, height, data: Array<number>(size * height).fill(1) }))
    scene.cache.tilemap.add(marshKey, { ...source, data: { ...tiled, width: size, height, layers } })
  }
  return { key: marshKey, map, ground: new Ground(tiles, size, height, GROUND_TERRAIN.water) }
}
