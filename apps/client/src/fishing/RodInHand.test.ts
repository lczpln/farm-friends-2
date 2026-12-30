import { vec2, ZONE_KIND, type GameMap, type PlayerDoc } from '@ff2/shared'
import { describe, expect, it, vi } from 'vitest'
import type { Player } from '../entities/Player'
import type { ToolChip } from '../ui/hud/ToolChip'
import { RodInHand } from './RodInHand'

function setup() {
  const area = [vec2(0, 0), vec2(2, 0), vec2(2, 2), vec2(0, 2)]
  const parts = { cast: vi.fn(), putAway: vi.fn(), makeRoom: vi.fn() }
  const show = vi.fn()
  const rod = new RodInHand({
    ...parts,
    map: { zones: [{ name: 'rio', kind: ZONE_KIND.water, area }] } as unknown as GameMap,
    doc: () => ({ tools: { tiers: { vara: 0 } } }) as unknown as PlayerDoc,
    player: {} as Player,
    chip: { show } as unknown as ToolChip,
  })
  return { rod, show, ...parts }
}

describe('the rod in hand', () => {
  it('casts again on the water, and goes away on land or on what one walks on over the water', () => {
    const { rod, cast, putAway } = setup()
    rod.tap(vec2(1, 1))
    expect(cast).toHaveBeenCalledExactlyOnceWith({ x: 1, y: 1 })
    expect(putAway).not.toHaveBeenCalled()
    rod.tap(vec2(5, 5))
    rod.tap(vec2(1, 1), true)
    expect(putAway).toHaveBeenCalledTimes(2)
    expect(cast).toHaveBeenCalledOnce()
  })

  it('comes to the hand when a rod is chosen in the Bolsa, never with a bait', () => {
    const { rod, show, makeRoom } = setup()
    rod.equipped('isca-minhoca')
    expect(show).not.toHaveBeenCalled()
    rod.equipped('ferramenta-vara-bronze')
    expect(makeRoom).toHaveBeenCalledOnce()
    expect(show).toHaveBeenCalledOnce()
  })
})
