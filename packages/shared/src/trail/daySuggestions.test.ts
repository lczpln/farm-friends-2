import { describe, expect, it } from 'vitest'
import { DAY_MS } from '../constants/time'
import type { TrailSuggestions } from '../player/PlayerDoc'
import { blockCentroid } from '../world'
import { settleDaySuggestions } from './daySuggestions'
import { SUGGESTION_ACTIVE_WITHIN_MS } from './trailConstants'
import type { TrailFarm } from './trailRules'

const NOW = Date.UTC(2026, 11, 18, 12)
const me = { id: 'me', world: blockCentroid('campo') }
const farm = (id: string, east: number, over: Partial<TrailFarm> = {}): TrailFarm => ({
  id,
  world: { x: me.world.x + east, y: me.world.y },
  lastPlayedAt: NOW,
  acceptsVisits: true,
  blocked: false,
  ...over,
})
const fresh = (): TrailSuggestions => ({ day: 0, ids: [] })

describe("the day's suggested neighbours (#337)", () => {
  it('keeps the morning picks all day, even when a closer farm turns up (edge case 7)', () => {
    const state = fresh()
    expect(settleDaySuggestions(state, me, new Set(), [farm('b', 2), farm('c', 3)], NOW)).toEqual(['b', 'c'])
    const later = NOW + 60_000
    expect(settleDaySuggestions(state, me, new Set(), [farm('a', 1), farm('b', 2), farm('c', 3)], later)).toEqual([
      'b',
      'c',
    ])
  })

  it('starts over from the ranking on a new day', () => {
    const state = fresh()
    settleDaySuggestions(state, me, new Set(), [farm('b', 2), farm('c', 3)], NOW)
    const tomorrow = NOW + DAY_MS
    expect(settleDaySuggestions(state, me, new Set(), [farm('a', 1), farm('b', 2)], tomorrow)).toEqual(['a', 'b'])
  })

  it('fills an empty slot when a first player arrives (edge cases 1, 2)', () => {
    const state = fresh()
    expect(settleDaySuggestions(state, me, new Set(), [], NOW)).toEqual([])
    expect(settleDaySuggestions(state, me, new Set(), [farm('new', 4)], NOW + 1)).toEqual(['new'])
  })

  it('drops a pick that became a friend, went idle or closed visits, and fills the slot (edge cases 5, 6)', () => {
    const state = fresh()
    settleDaySuggestions(state, me, new Set(), [farm('a', 1), farm('b', 2), farm('c', 3)], NOW)
    const idleA = farm('a', 1, { lastPlayedAt: NOW - SUGGESTION_ACTIVE_WITHIN_MS - 1 })
    expect(settleDaySuggestions(state, me, new Set(['b']), [idleA, farm('b', 2), farm('c', 3)], NOW + 1)).toEqual(['c'])
    const closedC = farm('c', 3, { acceptsVisits: false })
    expect(settleDaySuggestions(state, me, new Set(['b']), [closedC, farm('d', 4)], NOW + 2)).toEqual(['d'])
  })

  it('replaces a deleted farm on the next load without changing the active walk (edge cases 6, 9)', () => {
    const state = fresh()
    const first = settleDaySuggestions(state, me, new Set(), [farm('a', 1), farm('b', 2)], NOW)
    const next = settleDaySuggestions(state, me, new Set(), [farm('b', 2), farm('c', 1), farm('d', 3)], NOW + 1)
    expect(first).toEqual(['a', 'b'])
    expect(next).toEqual(['b', 'c'])
    expect(state.ids).toEqual(next)
  })

  it('has none once the player has three friends (edge case 8)', () => {
    const state = fresh()
    settleDaySuggestions(state, me, new Set(), [farm('a', 1)], NOW)
    expect(settleDaySuggestions(state, me, new Set(['x', 'y', 'z']), [farm('a', 1)], NOW + 1)).toEqual([])
    expect(state.ids).toEqual([])
  })
})
