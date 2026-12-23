import type Phaser from 'phaser'
import { expect, it } from 'vitest'
import { keepScreensFixed } from './keepScreensFixed'
import { FAR_ZOOM } from './worldZoom'

type Listener = () => void

/** A screen-fixed notice line, wrapped at `maxWidth` like Phaser does: on its scaled width. */
function notice(maxWidth: number) {
  return {
    visible: true,
    scrollFactorX: 0,
    scrollFactorY: 0,
    depth: 0,
    x: 40,
    y: 100,
    scaleX: 1,
    scaleY: 1,
    maxWidth,
    setPosition(x: number, y: number) {
      Object.assign(this, { x, y })
      return this
    },
    setScale(scaleX: number, scaleY: number) {
      Object.assign(this, { scaleX, scaleY })
      return this
    },
    breaks(lineWidth: number) {
      return lineWidth * this.scaleX > this.maxWidth
    },
  }
}

it('wraps screen texts at the same words with the world zoomed out as at the original framing (#651)', () => {
  const listeners = new Map<string, Listener>()
  const line = notice(272)
  const scene = {
    cameras: { main: { zoom: FAR_ZOOM, width: 360, height: 780 } },
    children: { list: [line] },
    input: { hitTestPointer: () => [] },
    events: { on: (event: string, listener: Listener) => listeners.set(event, listener), once: () => undefined },
  }
  keepScreensFixed(scene as unknown as Phaser.Scene)

  listeners.get('prerender')!()
  expect(line.scaleX).toBeCloseTo(1 / FAR_ZOOM)
  expect([202, 272, 273].map((width) => line.breaks(width))).toEqual([false, false, true])

  listeners.get('render')!()
  expect(line).toMatchObject({ x: 40, y: 100, scaleX: 1, scaleY: 1, maxWidth: 272 })
})
