import { describe, expect, it } from 'vitest'
import { WALK_SPEED_TILES_PER_SECOND } from '../constants/movement'
import { DAY_MS, HOUR_MS, MINUTE_MS, SECOND_MS } from '../constants/time'
import { isBrazilNight } from '../time/brazilTime'
import { BREJO_DECK, BREJO_DOCKS, BREJO_EXIT, brejoDistance, isBrejoDeck } from './deck'
import { BREJO_PAD, covered, deckGrid, marshDepth, riverOpen, tideFront } from './maps'
import { brejoTideAt, isBrejoFlooded, settleBrejoVisit } from './tide'

const noon = Date.parse('2026-12-28T12:00:00-03:00')
const evening = Date.parse('2026-12-28T19:00:00-03:00')
const max = marshDepth

describe.each([noon, evening])('Brejo opening at %i', (start) => {
  const end = start + 3 * HOUR_MS
  const receding = start - 10 * MINUTE_MS
  const warning = end - 10 * MINUTE_MS
  const flooded = (ms: number, depth: number) => isBrejoFlooded(brejoTideAt(ms), depth, max)

  it('gradually reveals the path without allowing early access', () => {
    expect(brejoTideAt(receding - 1)).toEqual({ phase: 'high', canEnter: false, dryFraction: 0, closesAtMs: end })
    expect(brejoTideAt(receding)).toMatchObject({ phase: 'receding', dryFraction: 0 })
    expect(brejoTideAt(start - 5 * MINUTE_MS).dryFraction).toBe(0.5)
    expect(brejoTideAt(start - 1).canEnter).toBe(false)
    expect(brejoTideAt(start)).toEqual({ phase: 'low', canEnter: true, dryFraction: 1, closesAtMs: end })
    expect(isBrazilNight(start)).toBe(start === evening)
    expect(isBrazilNight(end - 1)).toBe(start === evening)
  })

  it('warns before the far dock floods, advancing toward the exit until closing', () => {
    expect(brejoTideAt(warning - 1).phase).toBe('low')
    expect(brejoTideAt(warning)).toEqual({ phase: 'rising', canEnter: true, dryFraction: 1, closesAtMs: end })
    expect(flooded(warning + MINUTE_MS - 1, max)).toBe(false)
    expect(flooded(warning + MINUTE_MS, max)).toBe(true)
    expect(flooded(warning + MINUTE_MS, max / 2)).toBe(false)
    expect(flooded(end - MINUTE_MS, max / 2)).toBe(true)
    expect(flooded(end - 1, 0)).toBe(false)
    expect(flooded(end, 0)).toBe(true)
    expect(brejoTideAt(end)).toEqual({
      phase: 'high',
      canEnter: false,
      dryFraction: 0,
      closesAtMs: (start === noon ? evening : noon + DAY_MS) + 3 * HOUR_MS,
    })
  })

  it('crosses all 32 diagonals at the same speed and shuts entry at the landing, before the last four planks', () => {
    expect(marshDepth).toBe(32)
    const stride = (9 * MINUTE_MS) / marshDepth
    const at = (distance: number) => end - distance * stride
    for (let d = 0; d <= marshDepth; d++) {
      expect(tideFront(brejoTideAt(at(d)))).toBeCloseTo(d)
      expect(flooded(at(d) - 1, d)).toBe(false)
      expect(flooded(at(d), d)).toBe(true)
    }
    expect(riverOpen(brejoTideAt(at(4) - 1))).toBe(true)
    expect(riverOpen(brejoTideAt(at(4)))).toBe(false)
    for (let v = 15; v <= 19; v++) {
      const d = 19 - v
      expect(brejoDistance(15, v)).toBe(d)
      for (const delta of [-1, 0]) {
        const tide = brejoTideAt(at(d) + delta)
        const blocked = deckGrid(tide).isBlockedAt(BREJO_PAD + 15.5, BREJO_PAD + v + 0.5)
        expect(covered(tide, 15, v)).toBe(delta === 0)
        expect(blocked).toBe(delta === 0)
        expect(settleBrejoVisit({ enteredAtMs: start, distanceTiles: d }, at(d) + delta, marshDepth).rescued).toBe(
          blocked,
        )
      }
    }
  })

  it('settles a visit as soon as the saved tile is submerged, even before closing', () => {
    const visit = { enteredAtMs: start, distanceTiles: max }
    expect(settleBrejoVisit(visit, warning, max)).toEqual({ visit, rescued: false })
    expect(settleBrejoVisit(visit, warning + MINUTE_MS, max)).toEqual({ visit: null, rescued: true })
  })
})

it('settles the original flood once across later low tides', () => {
  const visit = { enteredAtMs: noon, distanceTiles: 0 }
  for (const login of [evening, noon + 4 * DAY_MS]) {
    const result = settleBrejoVisit(visit, login, max)
    expect(result).toEqual({ visit: null, rescued: true })
    expect(settleBrejoVisit(result.visit, login + DAY_MS, max)).toEqual({ visit: null, rescued: false })
  }
})

it('keeps a walkable path from every dry tile to the very last plank, including the outside corner', () => {
  for (const dock of BREJO_DOCKS) expect(isBrejoDeck(dock.x, dock.y)).toBe(true)
  expect(brejoDistance(16, 15)).toBe(brejoDistance(15, 15))
  const end = noon + 3 * HOUR_MS
  const stride = (9 * MINUTE_MS) / marshDepth
  let longest = 0
  for (let depth = marshDepth; depth >= 0; depth--) {
    const grid = deckGrid(brejoTideAt(end - depth * stride - 1))
    const dry = (u: number, v: number) => !grid.isBlockedAt(BREJO_PAD + u + 0.5, BREJO_PAD + v + 0.5)
    const queue = [{ ...BREJO_EXIT, steps: 0 }] as { x: number; y: number; steps: number }[]
    const visited = new Set<string>()
    for (const { x, y, steps } of queue) {
      const key = x + ',' + y
      if (visited.has(key)) continue
      visited.add(key)
      longest = Math.max(longest, steps)
      for (const [u, v] of [
        [x, y + 1],
        [x, y - 1],
        [x + 1, y],
        [x - 1, y],
      ] as const) {
        if (dry(u, v) && brejoDistance(u, v) >= brejoDistance(x, y)) queue.push({ x: u, y: v, steps: steps + 1 })
      }
    }
    let dryCount = 0
    for (const [v, row] of BREJO_DECK.entries()) {
      for (let u = 0; u < row.length; u++) if (dry(u, v)) dryCount++
    }
    if (depth === marshDepth) expect(dryCount).toBe(66)
    expect(visited.size).toBe(dryCount)
  }
  expect(longest).toBe(32)
  const travel = (longest / WALK_SPEED_TILES_PER_SECOND) * SECOND_MS
  // Even with 30 seconds to react and half speed, reach the last plank before the grove goes under.
  const arrival = end - 10 * MINUTE_MS + 30 * SECOND_MS + 2 * travel
  expect(isBrejoFlooded(brejoTideAt(arrival), marshDepth, marshDepth)).toBe(false)
})
