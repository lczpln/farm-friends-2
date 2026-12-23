import { defaultStarterLook, TRAIL_GATE_KIND, type TrailGate } from '@ff2/shared'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { TrailGateWatch } from './TrailGateWatch'

const gate = (owner: string): TrailGate => ({
  owner,
  farm: owner,
  world: { x: 1, y: 1 },
  biome: 'campo',
  kind: TRAIL_GATE_KIND.suggested,
  online: false,
})
const friend = (name: string) => ({ name, farm: name, level: 1, look: defaultStarterLook('mulher'), online: false })

afterEach(() => vi.unstubAllGlobals())

describe('gate changes during a walk (#337)', () => {
  it('promotes the same gate immediately and ignores a late response from before acceptance', async () => {
    const bia = gate('Bia')
    const changed = vi.fn()
    const watch = new TrailGateWatch([bia], changed)
    const fetch = vi.fn().mockResolvedValue(Response.json({ gates: [bia] }))
    vi.stubGlobal('fetch', fetch)
    watch.approach()
    watch.approach()
    const read = watch.refresh()
    watch.friendsChanged({ friends: [friend('Bia')], received: [], sent: [] })
    await read
    expect(bia.kind).toBe(TRAIL_GATE_KIND.friend)
    expect(bia.look).toEqual(friend('Bia').look)
    expect(changed).toHaveBeenCalledExactlyOnceWith(bia, false, true)
    expect(fetch).toHaveBeenCalledTimes(1)
  })

  it('keeps an offline friend open, closes a missing suggestion and never adds a new gate to this seat', async () => {
    const bia = { ...gate('Bia'), kind: TRAIL_GATE_KIND.friend, online: true }
    const lu = gate('Lu')
    const gates = [bia, lu]
    const watch = new TrailGateWatch(gates, vi.fn())
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockRejectedValueOnce(new Error('network'))
        .mockResolvedValueOnce(Response.json({ gates: [gate('Rui'), { ...bia, online: false }] })),
    )
    await watch.refresh()
    expect(watch.isClosed(lu)).toBe(false)
    await watch.refresh()
    expect(bia.online).toBe(false)
    expect(watch.isClosed(bia)).toBe(false)
    expect(watch.isClosed(lu)).toBe(true)
    expect(gates.map((gate) => gate.farm)).toEqual(['Bia', 'Lu'])
  })

  it('closes remaining suggestions on the third friendship without waiting for another approach', () => {
    const lu = gate('Lu')
    const watch = new TrailGateWatch([lu], vi.fn())
    watch.friendsChanged({ friends: ['Bia', 'Rui', 'Dora'].map(friend), received: [], sent: [] })
    expect(watch.isClosed(lu)).toBe(true)
  })
})
