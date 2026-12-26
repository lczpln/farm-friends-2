import { describe, expect, it } from 'vitest'
import { ZONE_KIND } from '../constants/reach'
import { vec2 } from '../iso/vector'
import type { GameMap } from '../maps/GameMap'
import { CAST_PHASE, castPhaseOf, floatPlace } from './castView'
import { BITE_WINDOW_MS } from './fishing'

const line = { x: 1, y: 1, castAt: 0, biteAt: 3000, hooked: false }

describe("another player's line", () => {
  it('floats, bites at its moment and fights only once the angler hooked it', () => {
    expect(castPhaseOf(line, line.biteAt - 1)).toBe(CAST_PHASE.floating)
    expect(castPhaseOf(line, line.biteAt)).toBe(CAST_PHASE.biting)
    expect(castPhaseOf(line, line.biteAt + BITE_WINDOW_MS)).toBe(CAST_PHASE.biting)
    // Nobody hooked it: the fish is gone and the float comes up again.
    expect(castPhaseOf(line, line.biteAt + BITE_WINDOW_MS * 2)).toBe(CAST_PHASE.floating)
    expect(castPhaseOf({ ...line, hooked: true }, line.biteAt + 60_000)).toBe(CAST_PHASE.fighting)
  })

  it("has its float where it was thrown, or at the water's edge when that is on land or too far", () => {
    const area = [vec2(10, 0), vec2(20, 0), vec2(20, 20), vec2(10, 20)]
    const map = { zones: [{ kind: ZONE_KIND.water, area }] } as unknown as GameMap
    const angler = vec2(9, 5)
    expect(floatPlace(map, angler, vec2(10.8, 5))).toEqual(vec2(10.8, 5))
    for (const thrown of [undefined, vec2(8, 5), vec2(18, 5)])
      expect(floatPlace(map, angler, thrown)).toEqual(vec2(10, 5))
  })
})
