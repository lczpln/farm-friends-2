import { describe, it, expect } from 'vitest'
import {
  brejoMap,
  BREJO_EXIT,
  BREJO_PAD,
  deckGrid,
  tileToWorld,
  vec2,
  TILE_HEIGHT,
  brejoDistance,
  brejoTideAt,
  isBrejoDeck,
  isBrejoFlooded,
  settleBrejoVisit,
  clearing,
  grove,
  inGrove,
  marshDepth,
  tideFront,
} from '@ff2/shared'

import { FloodPass, finalWaterline, washOverMs, plankClearedMs, frontY } from './floodFinish'

const close = Date.parse('2026-12-28T15:00:00-03:00')
const tide = (seconds: number) => brejoTideAt(close - seconds * 1000)
const cells = grove.flatMap((row, v) => [...row].flatMap((_, u) => (clearing(u, v) ? [{ u, v }] : [])))

describe('Brejo marsh landing', () => {
  it('leaves each stump accessible from the clearing without stepping onto the roots', () => {
    expect(cells).toHaveLength(16)
    expect(grove.join('').match(/#/g)).toHaveLength(2)
    for (const [x, y] of [
      [1, 6],
      [3, 3],
    ] as const) {
      expect(inGrove(x, y)).toBe(true)
      expect(clearing(x, y)).toBe(false)
    }
    for (const [x, y] of [
      [2, 5],
      [3, 4],
      [2, 4],
      [3, 5],
    ] as const)
      expect(clearing(x, y)).toBe(true)
    expect(isBrejoDeck(4, 4) && isBrejoDeck(4, 5)).toBe(true)
  })
  it('connects every clearing tile to the dock without moving deeper', () => {
    const escape = (u: number, v: number): boolean => {
      if (isBrejoDeck(u, v)) return true
      if (!clearing(u, v)) return false
      return escape(u + 1, v) || escape(u, v + 1)
    }
    for (const { u, v } of cells) expect(escape(u, v)).toBe(true)
  })
  it('clears the plank before the farmer sinks and passes the end of the map before fading', () => {
    const { widthTiles, heightTiles } = brejoMap(tide(12))
    const end = ((widthTiles + heightTiles) * TILE_HEIGHT) / 2
    for (const start of [405, 863, 970]) {
      expect(finalWaterline(start, 0)).toBe(start)
      expect(finalWaterline(start, plankClearedMs)).toBeGreaterThan(start + 2 * TILE_HEIGHT + 11)
      expect(finalWaterline(start, washOverMs)).toBeGreaterThan(end + 90)
      expect(finalWaterline(start, washOverMs + 500)).toBe(finalWaterline(start, washOverMs))
    }
  })
  it('moves uniformly through every exit plank, with the collision reaching its centre at the same instant', () => {
    const step = TILE_HEIGHT / 2
    for (let v = 15; v <= BREJO_EXIT.y; v++) {
      const x = BREJO_PAD + BREJO_EXIT.x + 0.5,
        y = BREJO_PAD + v + 0.5
      const foot = tileToWorld(x, y, vec2())
      const seconds = ((BREJO_EXIT.y - v) * 540) / marshDepth
      const before = tide(seconds + 0.25),
        at = tide(seconds)
      expect(frontY(tideFront(before))).toBeCloseTo(foot.y - (step * marshDepth * 0.25) / 540)
      expect(deckGrid(before).isBlockedAt(x, y)).toBe(false)
      expect(frontY(tideFront(at))).toBeCloseTo(foot.y)
      expect(deckGrid(at).isBlockedAt(x, y)).toBe(true)
    }
  })
  it.each([0, 250, 1400])('keeps the threshold crop continuous through a %i ms rescue delay', (delay) => {
    const pass = new FloodPass()
    const last = frontY(0)
    const speed = ((TILE_HEIGHT / 2) * marshDepth) / 540000
    let cut = -Infinity
    for (let ms = -500; ms <= delay + washOverMs; ms += 10) {
      const now = close + ms
      pass.advance(brejoTideAt(now), now, ms >= delay ? ms - delay : undefined)
      expect(pass.crest).toBe(true)
      expect(pass.cut).toBeGreaterThanOrEqual(cut)
      expect(pass.y - pass.cut).toBeCloseTo(11)
      if (ms <= delay) expect(pass.y).toBeCloseTo(last + speed * ms)
      cut = pass.cut
    }
    expect(cut).toBeGreaterThan(last + TILE_HEIGHT)
  })
  it('matches the visible waterline, keeps the first minute safe and settles a rescue only once', () => {
    expect(marshDepth).toBe(32)
    for (const { u, v } of cells) {
      const distance = brejoDistance(u, v)
      expect(isBrejoFlooded(tide(541), distance, marshDepth)).toBe(false)
      for (let s = 600; s >= 0; s -= 1)
        expect(isBrejoFlooded(tide(s), distance, marshDepth)).toBe(tideFront(tide(s)) <= distance)
    }
    const visit = { enteredAtMs: close - 900000, distanceTiles: marshDepth }
    const first = settleBrejoVisit(visit, close - 540000, marshDepth)
    expect(first).toEqual({ visit: null, rescued: true })
    expect(settleBrejoVisit(first.visit, close, marshDepth).rescued).toBe(false)
  })
})
