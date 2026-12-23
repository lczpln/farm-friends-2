import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  COVERING_BOXES,
  FARM_MAP_FILE,
  FARM_MAP_FILES,
  GROWING_BOXES,
  loadTiledMap,
  type FarmMapFile,
  type MapPiece,
  type PieceBox,
  type TiledMap,
} from '@ff2/shared'
import { describe, expect, it } from 'vitest'
import { farmPieceArtFrame, pieceArtFrame } from './pieceName'
import { PIECE_LOOPS } from '../constants/motion'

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

/** Farm maps whose fixed trees wear their own art, and the pieces it replaces. */
const SCENERY_ART: Partial<Record<FarmMapFile, (piece: string) => boolean>> = {
  [FARM_MAP_FILE.forest]: (piece) => piece.startsWith('arvore'),
  [FARM_MAP_FILE.mountain]: (piece) => piece === 'pinheiro',
}

it.each(FARM_MAP_FILES)('draws only the fixed trees of Mata and Serra with their own art (%s)', (file) => {
  const pieces = piecesOf(file)
  const changed = pieces.filter((p) => farmPieceArtFrame(p) !== p.piece)
  const replaces = SCENERY_ART[file]
  expect(changed).toEqual(pieces.filter((p) => p.scenery && replaces?.(p.piece)))
  if (replaces) expect(changed.length).toBeGreaterThan(0)
  for (const piece of changed) {
    const frame = farmPieceArtFrame(piece)
    expect(frames[frame]).toBeDefined()
    expect(frames[`${frame}_sombra`]).toBeDefined()
    expect(frames[`${PIECE_LOOPS[frame]} 0`]).toBeDefined()
  }
})

it('keeps the pines of the Morro as they are (#641)', () => {
  const pines = piecesOf('morro').filter((p) => p.scenery && p.piece === 'pinheiro')
  expect(pines.length).toBeGreaterThan(0)
  expect(new Set(pines.map(pieceArtFrame))).toEqual(new Set(['pinheiro']))
})

function piecesOf(file: string): readonly MapPiece[] {
  return loadTiledMap(JSON.parse(readFileSync(join(here, `../../../../maps/${file}.tmj`), 'utf8')) as TiledMap).pieces
}
