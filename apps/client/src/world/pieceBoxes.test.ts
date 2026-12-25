import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  COVERING_BOXES,
  FARM_MAP_FILES,
  GROWING_BOXES,
  loadTiledMap,
  type MapPiece,
  type PieceBox,
  type TiledMap,
} from '@ff2/shared'
import { describe, expect, it } from 'vitest'
import { looksOf, TREE_LOOKS, type VariedTree } from '../constants/treeLooks'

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

/** The box round several pictures standing on one foot: a tree hides what any of its drawings would. */
function widest(boxes: readonly PieceBox[]): PieceBox {
  const most = (side: keyof PieceBox) => Math.max(...boxes.map((box) => box[side]))
  return { left: most('left'), right: most('right'), up: most('up'), down: most('down') }
}

/** A piece standing taller than this (world px) hides what grows behind it, so the growth rules must know it. */
const TALL_PX = 64

describe('piece pictures the growth rules use (#147)', () => {
  it.each(Object.entries({ ...COVERING_BOXES, ...GROWING_BOXES }))('%s matches the pieces atlas', (name, box) => {
    const looks = name in TREE_LOOKS ? looksOf(name as VariedTree) : [name]
    expect(widest(looks.map((look) => boxOf(frames[look]!)))).toEqual(box)
  })

  it('knows every tall piece of the farm maps', () => {
    for (const file of FARM_MAP_FILES) {
      for (const piece of piecesOf(file)) {
        const frame = frames[piece.piece]
        if (frame && boxOf(frame).up > TALL_PX) expect(COVERING_BOXES[piece.piece], piece.piece).toBeDefined()
      }
    }
  })
})

function piecesOf(file: string): readonly MapPiece[] {
  return loadTiledMap(JSON.parse(readFileSync(join(here, `../../../../maps/${file}.tmj`), 'utf8')) as TiledMap).pieces
}
