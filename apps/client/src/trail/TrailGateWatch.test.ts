import { defaultStarterLook, PLAYER_GROUP_MAX, TRAIL_GATE_KIND, type TrailGate } from '@ff2/shared'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { GATE_BADGE, TrailGateWatch } from './TrailGateWatch'

const gate = (owner: string): TrailGate => ({
  owner,
  farm: owner,
  createdAt: 0,
  biome: 'campo',
  kind: TRAIL_GATE_KIND.neighbour,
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
    expect(changed).toHaveBeenCalledExactlyOnceWith(bia, true)
    expect(fetch).toHaveBeenCalledTimes(1)
  })

  it('keeps an offline friend open, closes the gate of a farm that is gone and never adds a new gate to this seat', async () => {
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

  it('shows the letter from the request until the answer, only on the gate asked', () => {
    const bia = gate('Bia')
    const lu = gate('Lu')
    const changed = vi.fn()
    const watch = new TrailGateWatch([bia, lu], changed)
    watch.friendsChanged({ friends: [], received: [{ name: 'Lu' }], sent: [{ name: 'Bia' }] })
    expect([bia, lu].map((one) => watch.badgeOf(one))).toEqual([GATE_BADGE.waiting, GATE_BADGE.befriend])
    expect(changed).toHaveBeenCalledExactlyOnceWith(bia, true)
    // Refused quietly: it may be asked again.
    watch.friendsChanged({ friends: [], received: [], sent: [] })
    expect(watch.badgeOf(bia)).toBe(GATE_BADGE.befriend)
    // Asked before this walk: the letter is there from the start.
    const later = new TrailGateWatch([bia], vi.fn(), [{ name: 'Bia' }])
    expect(later.badgeOf(bia)).toBe(GATE_BADGE.waiting)
    later.friendsChanged({ friends: [friend('Bia')], received: [], sent: [] })
    expect(later.badgeOf(bia)).toBe(GATE_BADGE.friend)
  })

  it('stops suggesting neighbours while the list of friends is full, and closes no gate for it (#671)', () => {
    const lu = gate('Lu')
    const changed = vi.fn()
    const full = Array.from({ length: PLAYER_GROUP_MAX }, (_, index) => friend(`Amiga ${index}`))
    const watch = new TrailGateWatch([lu], changed)
    const listOf = (friends: typeof full) => watch.friendsChanged({ friends, received: [], sent: [] })
    listOf(full.slice(1))
    expect(watch.badgeOf(lu)).toBe(GATE_BADGE.befriend)
    expect(changed).not.toHaveBeenCalled()
    listOf(full)
    expect(watch.badgeOf(lu)).toBe(GATE_BADGE.neighbour)
    expect(watch.isClosed(lu)).toBe(false)
    expect(changed).toHaveBeenCalledExactlyOnceWith(lu, true)
    listOf(full.slice(1))
    expect(watch.badgeOf(lu)).toBe(GATE_BADGE.befriend)
    // Already full on coming in: the friends' gates tell, before the list is here.
    const friendGates = full.map(({ name }) => ({ ...gate(name), kind: TRAIL_GATE_KIND.friend }))
    expect(new TrailGateWatch([lu, ...friendGates], vi.fn()).badgeOf(lu)).toBe(GATE_BADGE.neighbour)
  })
})
