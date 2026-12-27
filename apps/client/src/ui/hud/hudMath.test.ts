import { HOUR_MS, levelSpan, OVEN } from '@ff2/shared'
import { describe, expect, it } from 'vitest'
import { MEAL_RING, XP_RING } from '../../constants/hud'
import { ART_PORTRAIT_WIDTH_PX } from '../../constants/render'
import { AREA_SLOT } from '../../constants/workArea'
import {
  energySegments,
  fanFirstX,
  isDaytime,
  mealClock,
  restedReach,
  ringPixel,
  ringPoint,
  segmentSpans,
} from './hudMath'

describe('energy bar', () => {
  it('cuts the energy into segments of ten, the last one part full', () => {
    expect(energySegments(100, 100)).toEqual({ count: 10, full: 10, partial: 0, lastShare: 1 })
    expect(energySegments(73, 100)).toEqual({ count: 10, full: 7, partial: 0.3, lastShare: 1 })
    expect(energySegments(-5, 100)).toEqual({ count: 10, full: 0, partial: 0, lastShare: 1 })
  })

  it('ends a bar of 105 in a half segment that fills with the last 5', () => {
    expect(energySegments(105, 105)).toEqual({ count: 11, full: 11, partial: 0, lastShare: 0.5 })
    expect(energySegments(104, 105)).toMatchObject({ full: 10, partial: 0.8 })
    const spans = segmentSpans(103, 11, 1, 0.5)
    expect(spans[10]!.width).toBe(4) // half of the 8.9 px a whole segment gets
    expect(spans[10]!.x + spans[10]!.width).toBe(103)
  })

  it('lays segments edge to edge on whole pixels, gaps between them', () => {
    const spans = segmentSpans(103, 10, 1)
    expect(spans[0]).toEqual({ x: 0, width: 10 })
    const last = spans[9]!
    expect(last.x + last.width).toBe(103)
    expect(spans.every((s) => Number.isInteger(s.x) && Number.isInteger(s.width))).toBe(true)
  })
})

describe('XP ring', () => {
  const middle = XP_RING.size / 2
  const top = { x: middle, y: middle - (XP_RING.bandFrom + XP_RING.bandTo) / 2 }
  const bottom = { x: middle, y: middle + (XP_RING.bandFrom + XP_RING.bandTo) / 2 - 1 }

  it('fills clockwise from the top', () => {
    expect(ringPixel(top.x, top.y, 0)).toMatch(/^groove/)
    expect(ringPixel(top.x, top.y, 0.1)).toMatch(/^gold/)
    expect(ringPixel(bottom.x, bottom.y, 0.4)).toMatch(/^groove/)
    expect(ringPixel(bottom.x, bottom.y, 0.6)).toMatch(/^gold/)
  })

  it('shows the rested pool in lime from the gold to where it reaches, and nothing without one', () => {
    expect(ringPixel(top.x, top.y, 0, 0.1)).toMatch(/^rested/)
    expect(ringPixel(bottom.x, bottom.y, 0.1, 0.6)).toMatch(/^rested/)
    expect(ringPixel(bottom.x, bottom.y, 0.1, 0.4)).toMatch(/^groove/)
    expect(ringPixel(bottom.x, bottom.y, 0.6, 0.9)).toMatch(/^gold/)
    expect(ringPixel(bottom.x, bottom.y, 0.1)).toMatch(/^groove/)
  })

  it('ends the lime where the jar’s creatures land to push it on (#206)', () => {
    const band = (XP_RING.bandFrom + XP_RING.bandTo) / 2
    for (const rested of [0.3, 0.5, 0.75, 0.95]) {
      const pixelAt = (turn: number) => {
        const { x, y } = ringPoint({ x: middle, y: middle }, turn, band)
        return ringPixel(Math.floor(x), Math.floor(y), 0.1, rested)
      }
      expect(pixelAt(rested - 0.02)).toMatch(/^rested/)
      expect(pixelAt(rested + 0.02)).toMatch(/^groove/)
    }
  })

  it('parts the gold from the lime with a dark line', () => {
    expect(ringPixel(bottom.x, bottom.y, 0.495, 0.9)).toBe('line')
    expect(ringPixel(bottom.x, bottom.y, 0.495)).toMatch(/^groove/)
  })

  it('reaches the rest of the ring when the rested pool passes the level end', () => {
    const span = levelSpan(5)
    expect(restedReach({ level: 5, xp: span / 4, restedXp: span / 4 })).toBe(0.5)
    expect(restedReach({ level: 5, xp: span / 2, restedXp: span })).toBe(1)
    expect(restedReach({ level: 5, xp: span / 4, restedXp: 0 })).toBe(0.25)
  })

  it('leaves the medal inside and the corners outside empty', () => {
    expect(ringPixel(middle, middle, 1)).toBe('none')
    expect(ringPixel(0, 0, 1)).toBe('none')
  })
})

describe('day clock', () => {
  it('shows the sun from 6h to 18h', () => {
    expect(isDaytime(6 * 60)).toBe(true)
    expect(isDaytime(18 * 60 - 1)).toBe(true)
    expect(isDaytime(18 * 60)).toBe(false)
    expect(isDaytime(5 * 60 + 59)).toBe(false)
  })
})

describe('meal countdown', () => {
  const duration = HOUR_MS * OVEN.satietyHours
  const doc = { lastMeal: OVEN.recipes[1].product, satisfiedUntil: duration }
  it('keeps the consumed dish through a reload and honours the server deadline', () => {
    expect(mealClock(doc, 0)?.share).toBe(1)
    expect(mealClock({ ...doc }, duration / 2)).toEqual({ product: doc.lastMeal, remaining: duration / 2, share: 0.5 })
    expect(mealClock(doc, duration - 1)?.share).toBeGreaterThan(0)
    expect(mealClock(doc, duration)).toBeNull()
    expect(mealClock({ ...doc, lastMeal: null }, 0)).toBeNull()
  })
  it('leaves the dish clear and the clockwise half of the rim lit after two hours', () => {
    const mid = MEAL_RING.size / 2
    const px = (x: number) => ringPixel(x, mid, 0.5, 0.5, MEAL_RING)
    const band = Math.floor((MEAL_RING.bandFrom + MEAL_RING.bandTo) / 2)
    expect(px(mid)).toBe('none')
    expect(px(mid + band)).toMatch(/^gold/)
    expect(px(mid - band)).toMatch(/^groove/)
  })
})

describe('fan of work areas', () => {
  const { fanStep, size } = AREA_SLOT
  const last = (first: number, slots: number) => first + (slots - 1) * fanStep + size / 2

  it('stays over the chip while there is room', () => {
    expect(fanFirstX(3, 180, 400)).toBe(180 - fanStep)
  })

  it('moves left as a whole to leave the microphone the gap its slots have', () => {
    expect(last(fanFirstX(5, 280, 300), 5)).toBe(300 - (fanStep - size))
  })

  it('has room for the five shapes of diamond on the narrowest screen', () => {
    const micLeft = ART_PORTRAIT_WIDTH_PX - 2 * size
    expect(fanFirstX(5, ART_PORTRAIT_WIDTH_PX / 2, micLeft) - size / 2).toBeGreaterThan(0)
  })
})
