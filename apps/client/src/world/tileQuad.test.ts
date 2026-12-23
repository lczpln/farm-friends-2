import { TILE_HALF_HEIGHT, TILE_HALF_WIDTH, TILE_HEIGHT, TILE_WIDTH } from '@ff2/shared'
import { describe, expect, it } from 'vitest'
import { GROUND_SEAM_OVERLAP_PX } from '../constants/render'
import { FAR_ZOOM } from '../view/worldZoom'
import { growQuad } from './tileQuad'

/** The coarsest grid WebGL lets a GPU snap a corner to (SUBPIXEL_BITS 4), in canvas px. */
const GPU_SNAP = 1 / 16
const snap = (value: number) => Math.round(value / GPU_SNAP) * GPU_SNAP
/** A block of canvas px in the middle of the tiles laid below, away from their outer edge. */
const VIEW_PX = 90
const CELLS = [...Array(9).keys()].map((index) => index - 4)
const ZOOM_STEPS = 12

/** The tile's quad on the canvas as the GPU sees it. */
function drawnTile(u: number, v: number, scale: number, overlap: number) {
  const left = (u - v - 1) * TILE_HALF_WIDTH * scale + VIEW_PX / 2
  const top = (u + v) * TILE_HALF_HEIGHT * scale + VIEW_PX / 2
  const right = left + TILE_WIDTH * scale
  const bottom = top + TILE_HEIGHT * scale
  const quad = [left, top, left, bottom, right, bottom, right, top]
  growQuad(quad, overlap * scale)
  return { left: snap(quad[0]!), top: snap(quad[1]!), right: snap(quad[4]!), bottom: snap(quad[5]!) }
}

/** Whether the tile's nearest texel at a canvas px centre is inside its diamond. */
function covers(tile: ReturnType<typeof drawnTile>, x: number, y: number): boolean {
  const s = Math.floor(((x + 0.5 - tile.left) / (tile.right - tile.left)) * TILE_WIDTH)
  const t = Math.floor(((y + 0.5 - tile.top) / (tile.bottom - tile.top)) * TILE_HEIGHT)
  if (s < 0 || t < 0 || s >= TILE_WIDTH || t >= TILE_HEIGHT) return false
  return (
    Math.abs(s + 0.5 - TILE_HALF_WIDTH) / TILE_HALF_WIDTH + Math.abs(t + 0.5 - TILE_HALF_HEIGHT) / TILE_HALF_HEIGHT < 1
  )
}

function holes(scale: number, overlap: number): number {
  const tiles = CELLS.flatMap((u) => CELLS.map((v) => drawnTile(u, v, scale, overlap)))
  let count = 0
  for (let y = 0; y < VIEW_PX; y++)
    for (let x = 0; x < VIEW_PX; x++) if (!tiles.some((tile) => covers(tile, x, y))) count++
  return count
}

const zooms = [...Array(ZOOM_STEPS + 1).keys()].map((step) => FAR_ZOOM + ((1 - FAR_ZOOM) * step) / ZOOM_STEPS)

describe('ground tile seams', () => {
  it('leave no px uncovered at any zoom, on whole and broken screen scales', () => {
    for (const screenScale of [1, 1.5, 2])
      for (const zoom of zooms)
        expect(holes(screenScale * zoom, GROUND_SEAM_OVERLAP_PX), `${screenScale} x ${zoom}`).toBe(0)
  })

  it('would open without the overlap', () => {
    expect(zooms.some((zoom) => holes(2 * zoom, 0) > 0)).toBe(true)
  })
})
