import { expect, it } from 'vitest'
import { SHADOW_BLOCK } from '../constants/shadow'
import { FilledBlocks } from './filledBlocks'
import { layShadow, type ShadowStamp } from './pieceShadow'

const SIDE = 1024

it('tells every px a shadow is stamped on, trimmed mask and low sun included, and not the empty ground round it', () => {
  // A mask of 40x12 px at (30, 70) of a 100x90 picture.
  const frame = { realWidth: 100, realHeight: 90, x: 30, y: 70, width: 40, height: 12 }
  const stamped: { x: number; y: number }[] = []
  const texture = {
    scene: { textures: { getFrame: () => frame } },
    stamp: (_key: string, _frame: string, x: number, y: number) => stamped.push({ x, y }),
  }
  const stamp: ShadowStamp = { frame: 'arvore_sombra', x: 500.5, y: 400.25, pivotX: 0.5, pivotY: 0.8, height: 64 }
  const filled = new FilledBlocks({ x: 0, y: 0, width: SIDE, height: SIDE }, SHADOW_BLOCK)
  layShadow(texture as never, 100, 50, stamp, { minute: 0, length: 2, turn: 0, strength: 1 }, filled)
  expect(stamped.length).toBeGreaterThan(20)
  const parts = filled.within({ x: 0, y: 0, width: SIDE, height: SIDE })
  for (const { x, y } of stamped) {
    const left = Math.round(x) - 50 + frame.x
    const top = Math.round(y) - 72 + frame.y
    for (const [px, py] of [
      [left, top],
      [left + frame.width - 1, top + frame.height - 1],
    ] as const) {
      const over = parts.filter((p) => px >= p.x && px < p.x + p.width && py >= p.y && py < p.y + p.height)
      expect(over, `${px},${py}`).toHaveLength(1)
    }
  }
  const drawn = parts.reduce((sum, { width, height }) => sum + width * height, 0)
  expect(drawn).toBeLessThan(SHADOW_BLOCK.width * SHADOW_BLOCK.height * 8)
})
