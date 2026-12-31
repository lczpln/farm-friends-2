import type Phaser from 'phaser'
import { EventEmitter } from 'node:events'
import { describe, expect, it, vi } from 'vitest'

vi.mock('phaser', () => ({
  default: {
    Math: { Clamp: (v: number, min: number, max: number) => Math.min(max, Math.max(min, v)) },
    Scenes: { Events: { SHUTDOWN: 'shutdown' } },
  },
}))
const { RowScroll } = await import('./RowScroll')

const ROW = 44
const VISIBLE = 4
const TRACK = 160

function list(total?: number) {
  const input = new EventEmitter()
  const thumb = { visible: true, y: 0, height: 0 }
  const rectangle = {
    setVisible: (visible: boolean) => Object.assign(thumb, { visible }) && rectangle,
    setY: (y: number) => Object.assign(thumb, { y }) && rectangle,
    setDisplaySize: (_width: number, height: number) => Object.assign(thumb, { height }) && rectangle,
  }
  const scroll = new RowScroll(
    { input, events: new EventEmitter() } as unknown as Phaser.Scene,
    { visible: VISIBLE, height: ROW },
    300,
    () => ({ x: 10, y: 100 }),
    rectangle as unknown as Phaser.GameObjects.Rectangle,
    { top: 50, height: TRACK },
    () => {},
  )
  if (total !== undefined) scroll.show(total)
  const drag = (fromY: number, toY: number) => {
    const pointer = { x: 50, y: fromY, downY: fromY, isDown: true }
    input.emit('pointerdown', pointer)
    pointer.y = toY
    input.emit('pointermove', pointer)
  }
  return { scroll, thumb, drag }
}

describe('RowScroll', () => {
  it('keeps the thumb hidden until the list first shows', () => {
    expect(list().thumb.visible).toBe(false)
  })

  it('drags by whole rows, stops at the last one and takes the thumb to the foot of its track', () => {
    const { scroll, thumb, drag } = list(VISIBLE + 1)
    expect(thumb).toMatchObject({ visible: true, y: 50 })
    drag(200, 200 - ROW * 3)
    expect(scroll.start).toBe(1)
    expect(thumb.y + thumb.height).toBe(50 + TRACK)
    scroll.show(VISIBLE + 1, scroll.start)
    expect(scroll.start).toBe(1)
  })

  it('stays still with no thumb when every row fits, and when the drag began off the list', () => {
    const short = list(VISIBLE)
    short.drag(200, 100)
    expect(short.scroll.start).toBe(0)
    expect(short.thumb.visible).toBe(false)
    const long = list(VISIBLE + 1)
    long.drag(90, 0)
    expect(long.scroll.start).toBe(0)
  })
})
