import { describe, expect, it } from 'vitest'
import type { Box } from '../names/nameBox'
import { choosePoses, liftOff, NOTHING_OVERHEAD, type Overhead, type PinPose, type StandingPin } from './pinPose'

/** A small rock standing on (x, y), its pin's beak near its top. */
const rock = (x: number, y: number): Box => ({ left: x - 14, right: x + 14, top: y - 22, bottom: y })
const pinOn = (x: number, y: number, pose: PinPose = 'up'): StandingPin => ({
  tip: { x, y: y - 17 },
  pose,
  thing: rock(x, y),
})
const VIEW: Box = { left: -180, right: 180, top: -320, bottom: 320 }
const near = (pins: StandingPin[], things: Box[] = [], flames: Box[] = [], overhead: Overhead = NOTHING_OVERHEAD) =>
  choosePoses(pins, { view: VIEW, things, flames, overhead }, false, 1)

describe('choosePoses', () => {
  it('stands every pin straight up where none is in the way of another', () => {
    expect(near([pinOn(0, 0), pinOn(100, 0), pinOn(0, 120)], [rock(200, 0)])).toEqual(['up', 'up', 'up'])
  })

  it('leans away from a thing in the queue that it would hide, with the camera near and away', () => {
    // The front rock's pin covers the one behind it, a little to its right (the critic's 6 on the rock of the 4).
    const pins = [pinOn(10, -40), pinOn(0, 0)]
    expect(near(pins)).toEqual(['up', 'left'])
    const around = { view: VIEW, things: [], flames: [], overhead: NOTHING_OVERHEAD }
    expect(choosePoses(pins, around, true, 1 / 0.67)).toEqual(['up', 'left'])
    expect(near([pinOn(-10, -40), pinOn(0, 0)])).toEqual(['up', 'right'])
  })

  it('leans away from what one may tap next, to the side where it hides no other number', () => {
    const behind = rock(0, -32)
    expect(near([pinOn(0, 0)], [behind])).toEqual(['left'])
    expect(near([pinOn(-30, -5), pinOn(0, 0)], [behind])).toEqual(['up', 'right'])
  })

  it('leans over a rock right behind a torch, its beak away from the flame it would seem to mean', () => {
    const flameAt = (x: number, y: number): Box => ({ left: x - 7, right: x + 7, top: y - 11, bottom: y + 11 })
    const copper = pinOn(0, 0)
    expect(near([copper], [], [flameAt(0, 7)])).toEqual(['left'])
    expect(near([copper], [], [flameAt(6, 7)])).toEqual(['right'])
    expect(near([copper], [], [flameAt(-6, 7)])).toEqual(['left'])
    // Beside the rock, or well before it, a torch is no matter.
    expect(near([copper], [], [flameAt(40, 7), flameAt(0, 50)])).toEqual(['up'])
  })

  it('leans into the screen where its edge would cut the number, and to that side when it must lean', () => {
    expect(near([pinOn(VIEW.left + 5, 0), pinOn(VIEW.right - 5, 0)])).toEqual(['right', 'left'])
    // Clear of the edge standing up, but not leaning that way.
    const [x, y] = [VIEW.left + 20, 0]
    expect(near([pinOn(x, y)])).toEqual(['up'])
    expect(near([pinOn(x, y)], [rock(x, y - 32)])).toEqual(['right'])
  })

  it('leans off a theft: its bar is over the plants beside the one he takes, its mask over those farther back', () => {
    const plantAt = (x: number, y: number): StandingPin => ({
      tip: { x, y: y - 19 },
      pose: 'up',
      thing: { left: x - 14, right: x + 14, top: y - 24, bottom: y },
    })
    const bar: Box = { left: -49, right: 49, top: -75, bottom: -50 }
    const mask: Box = { left: -16, right: 16, top: -120, bottom: -88 }
    const taken = { bars: [bar], masks: [mask] }
    expect(near([plantAt(-28, -32), plantAt(40, -32)], [], [], taken)).toEqual(['left', 'right'])
    expect(near([plantAt(8, -64)], [], [], taken)).toEqual(['right'])
    expect(near([plantAt(100, 0)], [], [], taken)).toEqual(['up'])
  })

  it('stands on the edge of a bar that lies over its thing, off the mask above it', () => {
    // Two nests side by side: the bar for the first lies over the egg of the second.
    const overhead: Overhead = {
      bars: [{ left: -46, right: 46, top: -64, bottom: -40 }],
      masks: [{ left: -16, right: 16, top: -124, bottom: -92 }],
    }
    const egg = { x: 7, y: -51 }
    const lift = liftOff(overhead, egg)
    expect(egg.y - lift).toBe(-64)
    const onTheBar: StandingPin = { tip: { x: egg.x, y: egg.y - lift }, pose: 'up', thing: rock(egg.x, -40) }
    expect(near([onTheBar], [], [], overhead)).toEqual(['right'])
    // Beside the bar, under it or behind the mask it stands on its thing.
    for (const tip of [
      { x: 50, y: -51 },
      { x: 7, y: -30 },
      { x: 7, y: -100 },
    ])
      expect(liftOff(overhead, tip)).toBe(0)
  })

  it('leaves a crown alone: a disc hides next to nothing of it', () => {
    expect(near([pinOn(0, 0)], [{ left: -70, right: 70, top: -200, bottom: -10 }])).toEqual(['up'])
  })

  it('keeps leaning while both ways hide as little, so it does not swing back and forth', () => {
    const hiddenAtItsEdge: Box = { left: 11, right: 31, top: -50, bottom: -20 }
    expect(near([pinOn(0, 0)], [hiddenAtItsEdge])).toEqual(['up'])
    expect(near([pinOn(0, 0, 'left')], [hiddenAtItsEdge])).toEqual(['left'])
  })
})
