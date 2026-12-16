import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { COVERING_BOXES, FARM_MAP_FILES, GROWING_BOXES, loadTiledMap, type PieceBox, type TiledMap } from '@ff2/shared'
import { describe, expect, it } from 'vitest'

interface AtlasFrame {
  sourceSize: { w: number; h: number }
  pivot: { x: number; y: number }
}

const here = dirname(fileURLToPath(import.meta.url))
const frames = (
  JSON.parse(readFileSync(join(here, '../../public/assets/atelier/phaser/pecas.json'), 'utf8')) as {
    frames: Record<string, AtlasFrame>
  }
).frames

/** A frame's picture round its pivot (the foot), in world px, as the atlas draws it. */
function boxOf(frame: AtlasFrame): PieceBox {
  const { w, h } = frame.sourceSize
  const { x, y } = frame.pivot
  return {
    left: Math.round(x * w),
    right: Math.round((1 - x) * w),
    up: Math.round(y * h),
    down: Math.round((1 - y) * h),
  }
}

/** A piece standing taller than this (world px) hides what grows behind it, so the growth rules must know it. */
const TALL_PX = 64

describe('piece pictures the growth rules use (#147)', () => {
  it.each(Object.entries({ ...COVERING_BOXES, ...GROWING_BOXES }))('%s matches the pieces atlas', (name, box) => {
    expect(boxOf(frames[name]!)).toEqual(box)
  })

  it('knows every tall piece of the farm maps', () => {
    for (const file of FARM_MAP_FILES) {
      const tiled = JSON.parse(readFileSync(join(here, `../../../../maps/${file}.tmj`), 'utf8')) as TiledMap
      for (const piece of loadTiledMap(tiled).pieces) {
        const frame = frames[piece.piece]
        if (frame && boxOf(frame).up > TALL_PX) expect(COVERING_BOXES[piece.piece], piece.piece).toBeDefined()
      }
    }
  })
})
