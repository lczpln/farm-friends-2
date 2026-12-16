import { describe, expect, it } from 'vitest'
import type { AsepriteSheet } from './asepriteSheet'
import { frameHasPixels, isTrimmedSheet, planPackedBake } from './packedBake'

describe('packedBake', () => {
  it('computes the union trim rect across layers and packs frames into a compact texture', () => {
    const body: AsepriteSheet = {
      frames: {
        'idle-down 0': {
          frame: { x: 0, y: 0, w: 20, h: 40 },
          trimmed: true,
          spriteSourceSize: { x: 50, y: 40, w: 20, h: 40 },
          sourceSize: { w: 121, h: 96 },
          duration: 200,
        },
        'idle-down 1': {
          frame: { x: 20, y: 0, w: 18, h: 40 },
          trimmed: true,
          spriteSourceSize: { x: 51, y: 40, w: 18, h: 40 },
          sourceSize: { w: 121, h: 96 },
          duration: 200,
        },
      },
      meta: { size: { w: 38, h: 40 }, frameTags: [{ name: 'idle-down', from: 0, to: 1 }] },
    }
    const hat: AsepriteSheet = {
      frames: {
        'idle-down 0': {
          frame: { x: 0, y: 0, w: 24, h: 12 },
          trimmed: true,
          spriteSourceSize: { x: 48, y: 32, w: 24, h: 12 },
          sourceSize: { w: 121, h: 96 },
          duration: 200,
        },
        'idle-down 1': {
          frame: { x: 0, y: 0, w: 1, h: 1 },
          trimmed: true,
          spriteSourceSize: { x: 0, y: 0, w: 0, h: 0 },
          sourceSize: { w: 121, h: 96 },
          duration: 200,
        },
      },
      meta: { size: { w: 24, h: 12 }, frameTags: [{ name: 'idle-down', from: 0, to: 1 }] },
    }

    expect(isTrimmedSheet(body)).toBe(true)
    expect(frameHasPixels(hat.frames['idle-down 0'])).toBe(true)
    expect(frameHasPixels(hat.frames['idle-down 1'])).toBe(false)

    const plan = planPackedBake(body, [body, hat], [121, 96])
    expect(plan.slots).toHaveLength(2)
    // Frame 0 union: x from 48 to 72 (w=24), y from 32 to 80 (h=48).
    expect(plan.slots[0]).toMatchObject({ name: 'idle-down 0', trimX: 48, trimY: 32, w: 24, h: 48 })
    // Frame 1 hat is empty, so union is just body: x=51, y=40, w=18, h=40.
    expect(plan.slots[1]).toMatchObject({ name: 'idle-down 1', trimX: 51, trimY: 40, w: 18, h: 40 })
    expect(plan.width * plan.height).toBeLessThan(121 * 96)
  })
})
