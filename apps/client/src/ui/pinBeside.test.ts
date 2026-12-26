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

type Step = ReturnType<typeof walkRound>[number]
/** The most of `measure` over the walk: thousands of steps, and an `expect` on each of them takes seconds. */
const worst = (steps: Step[], measure: (step: Step, i: number) => number): number =>
  steps.reduce((most, step, i) => Math.max(most, measure(step, i)), -Infinity)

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
    beside.place(free, place, [farmer], FRAME_MS, i === 0)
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
        for (const speed of [1, 12]) {
          const nearest = worst(walkRound(free, home, speed), ({ farmer, place }) => -apart(farmer, place))
          expect(-nearest).toBeGreaterThan(TOUCHING_PX)
        }
  })

  it('moves smoothly and leaves the pin in its own place away from the other', () => {
    for (const free of [phone, desktop])
      for (const home of homes) {
        const places = walkRound(free, home, 1)
        expect(worst(places, ({ place }, i) => apart(place, places[Math.max(0, i - 1)]!.place))).toBeLessThan(20)
        const away = places.filter(({ farmer, wanted }) => apart(farmer, wanted) > PINS_BESIDE.clearPx * 1.5)
        expect(worst(away, ({ place, wanted }) => apart(place, wanted))).toBeLessThan(2)
        const outside = ({ place: { x, y } }: Step) =>
          Math.max(free.left - x, x - free.right, free.top - y, y - free.bottom)
        expect(worst(places, outside)).toBeLessThanOrEqual(0)
      }
  })

  it('keeps a third pin off both others, however they cross, and in its own place when that is free', () => {
    const village = { x: 1300, y: 420 }
    for (const free of [phone, desktop])
      for (const home of [...homes, { x: 1300, y: 480 }]) {
        const beside = new PinBeside()
        const middle = { x: (free.left + free.right) / 2, y: (free.top + free.bottom) / 2 }
        const steps = walkRound(free, home, 6).map(({ farmer, place: house }, i) => {
          const wanted = pinSpot(free, middle.x + village.x, middle.y + village.y, spot())
          const place = { ...wanted }
          beside.place(free, place, [farmer, house], FRAME_MS, i === 0)
          return { farmer, house, wanted, place }
        })
        const nearest = Math.min(...steps.map((s) => Math.min(apart(s.place, s.farmer), apart(s.place, s.house))))
        expect(nearest).toBeGreaterThan(TOUCHING_PX)
        const jump = Math.max(...steps.map(({ place }, i) => apart(place, steps[Math.max(0, i - 1)]!.place)))
        expect(jump).toBeLessThan(40)
        const away = steps.filter((s) => Math.min(apart(s.wanted, s.farmer), apart(s.wanted, s.house)) > 100)
        if (away.length > 0) expect(Math.max(...away.map((s) => apart(s.wanted, s.place)))).toBeLessThan(2)
      }
  })

  it('stands on the edge beside the other when both point the same way', () => {
    const beside = new PinBeside()
    const farmer = pinSpot(phone, 2000, 330, spot())
    const place = { ...farmer }
    beside.place(phone, place, [farmer], FRAME_MS, true)
    expect(place.x).toBe(phone.right)
    expect(Math.abs(place.y - farmer.y)).toBe(PINS_BESIDE.clearPx)
  })

  it('keeps its side while the farmer goes to and fro right by it', () => {
    const beside = new PinBeside()
    const sides = new Set<number>()
    for (let i = 0; i < 200; i++) {
      const farmer = { x: phone.right, y: 330 + Math.round(Math.sin(i / 5) * PINS_BESIDE.turnPx) }
      const place = { x: phone.right, y: 330, angle: 0 }
      beside.place(phone, place, [farmer], FRAME_MS, i === 0)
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
        beside.place(phone, place, [other], FRAME_MS, fresh)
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
