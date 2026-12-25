import { describe, expect, it } from 'vitest'
import { PINS_BESIDE } from '../constants/ui'
import { pinSpot, type ScreenBox } from './farmerPinPlacement'
import { PinBeside } from './pinBeside'

const phone: ScreenBox = { left: 42, top: 90, right: 318, bottom: 560 }
const desktop: ScreenBox = { left: 42, top: 70, right: 1238, bottom: 640 }
const FRAME_MS = 16
/** The breathing discs' radii: any nearer and one covers the other. */
const TOUCHING_PX = 47

const spot = () => ({ x: 0, y: 0, angle: 0 })
const apart = (a: { x: number; y: number }, b: { x: number; y: number }): number => Math.hypot(a.x - b.x, a.y - b.y)

/** The farmer walks round the whole screen, past the house at `home`, there and back (px from the middle). */
function walkRound(free: ScreenBox, home: { x: number; y: number }, pxPerFrame: number) {
  const beside = new PinBeside()
  const middle = { x: (free.left + free.right) / 2, y: (free.top + free.bottom) / 2 }
  const steps = Math.ceil((2 * Math.PI * 1500) / pxPerFrame)
  const places = []
  for (let i = 0; i <= steps * 2; i++) {
    const angle = ((i <= steps ? i : 2 * steps - i) / steps) * 2 * Math.PI
    const farmer = pinSpot(free, middle.x + Math.cos(angle) * 1500, middle.y + Math.sin(angle) * 1500, spot())
    const wanted = pinSpot(free, middle.x + home.x, middle.y + home.y, spot())
    const place = { ...wanted }
    beside.place(free, place, farmer, FRAME_MS, i === 0)
    places.push({ farmer, wanted, place })
  }
  return places
}

describe('pins side by side', () => {
  const homes = [
    { x: 1400, y: 30 },
    { x: 900, y: 1500 },
    { x: -200, y: -1400 },
    { x: -1450, y: 1000 },
  ]

  it('never lets one cover the other, whichever way the farmer goes round, corners too', () => {
    for (const free of [phone, desktop])
      for (const home of homes)
        for (const speed of [1, 12])
          for (const { farmer, place } of walkRound(free, home, speed))
            expect(apart(farmer, place)).toBeGreaterThan(TOUCHING_PX)
  })

  it('moves smoothly and leaves the pin in its own place away from the other', () => {
    for (const free of [phone, desktop])
      for (const home of homes) {
        let last: { x: number; y: number } | undefined
        for (const { farmer, wanted, place } of walkRound(free, home, 1)) {
          if (last) expect(apart(last, place)).toBeLessThan(20)
          last = place
          if (apart(farmer, wanted) > PINS_BESIDE.clearPx * 1.5) expect(apart(place, wanted)).toBeLessThan(2)
          expect(place.x).toBeGreaterThanOrEqual(free.left)
          expect(place.x).toBeLessThanOrEqual(free.right)
          expect(place.y).toBeGreaterThanOrEqual(free.top)
          expect(place.y).toBeLessThanOrEqual(free.bottom)
        }
      }
  })

  it('stands on the edge beside the other when both point the same way', () => {
    const beside = new PinBeside()
    const farmer = pinSpot(phone, 2000, 330, spot())
    const place = { ...farmer }
    beside.place(phone, place, farmer, FRAME_MS, true)
    expect(place.x).toBe(phone.right)
    expect(Math.abs(place.y - farmer.y)).toBe(PINS_BESIDE.clearPx)
  })

  it('keeps its side while the farmer goes to and fro right by it', () => {
    const beside = new PinBeside()
    const sides = new Set<number>()
    for (let i = 0; i < 200; i++) {
      const farmer = { x: phone.right, y: 330 + Math.round(Math.sin(i / 5) * PINS_BESIDE.turnPx) }
      const place = { x: phone.right, y: 330, angle: 0 }
      beside.place(phone, place, farmer, FRAME_MS, i === 0)
      sides.add(Math.sign(place.y - farmer.y))
      expect(place.x).toBe(phone.right)
    }
    expect(sides.size).toBe(1)
  })

  it('slides aside when the other pin comes up and back once it is gone', () => {
    const beside = new PinBeside()
    const farmer = pinSpot(phone, 2000, 330, spot())
    const steps = (other: typeof farmer | undefined, fresh = false) =>
      Array.from({ length: 20 }, () => {
        const place = { ...farmer }
        beside.place(phone, place, other, FRAME_MS, fresh)
        return Math.abs(place.y - farmer.y)
      })
    expect(steps(undefined, true).at(-1)).toBe(0)
    const aside = steps(farmer)
    expect(aside[0]).toBeLessThan(10)
    expect(aside.at(-1)).toBe(PINS_BESIDE.clearPx)
    const back = steps(undefined)
    expect(back[0]).toBeGreaterThan(PINS_BESIDE.clearPx - 10)
    expect(back.at(-1)).toBe(0)
  })
})
