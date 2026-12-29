import type Phaser from 'phaser'
import {
  grove,
  Ground,
  GroundTileset,
  GROUND_TERRAIN,
  TILE_WIDTH,
  TILE_HEIGHT,
  type GroundTilesetData,
} from '@ff2/shared'
import {
  GROUND_TILESET_INFO_KEY,
  GROUND_TILESET_TEXTURE_KEY,
  PIECES_ATLAS_KEY,
  SHADOW_FRAME_SUFFIX,
} from '../../constants/assets'
import { SHADOW_ALPHA } from '../../constants/shadow'
import { DEPTH } from '../../constants/depth'
import { tileMasksOf } from '../../world/water/tilePixels'
import { TILE_PX } from '../../world/water/waterMap'
import { bendInWind } from '../windBend'
import { cell, deckRise } from './land'
import { showRows, type Image } from './MarshAtlas'

const key = 'brejo-grove'
const width = grove[0].length + 2
const height = grove.length + 2
const left = (height * TILE_WIDTH) / 2

/** Lift the native corner tiles as one layer. Water stays painted beneath it when the tide cuts the bank. */
function bankTexture(scene: Phaser.Scene) {
  if (scene.textures.exists(key)) return
  const sheet = scene.textures.get(GROUND_TILESET_TEXTURE_KEY).getSourceImage() as HTMLImageElement
  const maskOf = tileMasksOf(sheet)
  const ground = new Ground(
    new GroundTileset(scene.cache.json.get(GROUND_TILESET_INFO_KEY) as GroundTilesetData),
    width,
    height,
    GROUND_TERRAIN.water,
  )
  grove.forEach((row, v) =>
    [...row].forEach((terrain, u) => {
      if (terrain !== '.') ground.setCell(u + 1, v + 1, GROUND_TERRAIN.grass)
    }),
  )
  ground.setCell(3, 5, GROUND_TERRAIN.path)
  const canvas = scene.textures.createCanvas(
    key,
    ((width + height) * TILE_WIDTH) / 2,
    ((width + height) * TILE_HEIGHT) / 2,
  )!
  const ctx = canvas.context
  const columns = Math.floor(sheet.width / TILE_WIDTH)
  for (let v = 0; v < height; v++)
    for (let u = 0; u < width; u++) {
      const tile = ground.tileAt(u, v)
      const mask = maskOf(tile)
      if (mask && !mask.includes(TILE_PX.land)) continue
      const x = left + ((u - v - 1) * TILE_WIDTH) / 2,
        y = ((u + v) * TILE_HEIGHT) / 2
      ctx.drawImage(
        sheet,
        (tile % columns) * TILE_WIDTH,
        Math.floor(tile / columns) * TILE_HEIGHT,
        TILE_WIDTH,
        TILE_HEIGHT,
        x,
        y,
        TILE_WIDTH,
        TILE_HEIGHT,
      )
      if (!mask) continue
      const box = ctx.getImageData(x, y, TILE_WIDTH, TILE_HEIGHT)
      for (let i = 0; i < mask.length; i++) if (mask[i] === TILE_PX.water) box.data[i * 4 + 3] = 0
      ctx.putImageData(box, x, y)
    }
  canvas.refresh()
}

export class GroveBank {
  private readonly ground: Image
  private readonly grass: Image[] = []
  constructor(scene: Phaser.Scene) {
    bankTexture(scene)
    const top = cell(-1.5, -1.5)
    this.ground = scene.add
      .image(top.x - left, top.y - deckRise, key)
      .setOrigin(0)
      .setDepth(DEPTH.water + 0.1)
    for (const [name, u, v] of [
      ['tufo_flor', 1.2, 1.1],
      ['tufo_capim', 0.42, 2.1],
      ['florzinhas_p', 1.83, 1.43],
      ['tufo_capim', 0.55, 4.85],
      ['tufo_flor', 1.06, 3.65],
      ['tufo_capim', 2.2, 2.53],
      ['tufo_capim', 2.93, 3.43],
      ['florzinhas_p', 1.64, 5.87],
      ['tufo_flor', 0.51, 5.5],
      ['tufo_capim', 2.74, 5.5],
      ['arbusto', 0.23, 3.16],
      ['arbusto', 2.28, 1.04],
    ] as const) {
      const p = cell(u, v),
        x = Math.round(p.x),
        y = Math.round(p.y) - deckRise
      // Both bushes stay planted. The opaque part of the breaker hides the crop as it passes over the leaves.
      const flip = name === 'arbusto' && x > 0
      if (name === 'arbusto')
        this.grass.push(
          scene.add
            .image(x, y, PIECES_ATLAS_KEY, name + SHADOW_FRAME_SUFFIX)
            .setFlipX(flip)
            .setDepth(DEPTH.shadows)
            .setAlpha(SHADOW_ALPHA),
        )
      const plant = scene.add.image(x, y, PIECES_ATLAS_KEY, name).setFlipX(flip).setDepth(DEPTH.flatPieces)
      bendInWind(plant)
      this.grass.push(plant)
    }
  }
  update(line: number) {
    showRows(this.ground, line - this.ground.y, this.ground.height)
    for (const image of this.grass) showRows(image, line - image.y + image.displayOriginY, image.height)
  }
}
