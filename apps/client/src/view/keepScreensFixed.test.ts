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

it('tests taps on the parts of a screen container where they are drawn with the world zoomed out', () => {
  const listeners = new Map<string, Listener>()
  // A speech box: the container has no input, only the paper in it does.
  const box = Object.assign(notice(0), { list: [{ input: {} }] })
  const place = () => ({ x: box.x, y: box.y, scaleX: box.scaleX, scaleY: box.scaleY })
  const atHome = place()
  let tested = atHome
  const input = {
    hitTestPointer: (_pointer: unknown) => {
      tested = place()
      return []
    },
  }
  const scene = {
    cameras: { main: { zoom: FAR_ZOOM, width: 360, height: 780 } },
    children: { list: [box] },
    input,
    events: { on: (event: string, listener: Listener) => listeners.set(event, listener), once: () => undefined },
  }
  keepScreensFixed(scene as unknown as Phaser.Scene)

  listeners.get('prerender')!()
  const drawn = place()
  listeners.get('render')!()
  input.hitTestPointer({})

  expect(drawn).not.toEqual(atHome)
  expect(tested).toEqual(drawn)
  expect(place()).toEqual(atHome)
})
