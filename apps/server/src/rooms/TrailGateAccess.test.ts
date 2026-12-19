import { TRAIL_GATE_KIND, type TrailGate } from '@ff2/shared'
import { expect, it, vi } from 'vitest'
import { samplePlayerDoc } from '../testing/fixtures'
import { TrailGateAccess } from './TrailGateAccess'

it('checks friendship at the same gate after acceptance and refuses a missing owner (#337)', async () => {
  const doc = samplePlayerDoc('bia')
  const players = new Map([[doc.id, doc]])
  const gate: TrailGate = {
    kind: TRAIL_GATE_KIND.suggested,
    farm: doc.farm.name,
    owner: 'Bia',
    online: false,
    biome: doc.farm.biome,
    world: doc.farm.world,
  }
  const areFriends = vi.fn().mockResolvedValueOnce(false).mockResolvedValueOnce(true)
  const access = new TrailGateAccess(
    { allPlayers: () => players.values(), getPlayer: (id) => players.get(id) },
    { areFriends },
    [gate],
  )
  expect(await access.canVisit('lu', 'unknown')).toBe(false)
  expect(await access.canVisit('lu', gate.farm)).toBe(false)
  expect(await access.canVisit('lu', gate.farm)).toBe(true)
  expect(areFriends).toHaveBeenCalledWith('lu', 'bia')
  players.delete(doc.id)
  expect(await access.canVisit('lu', gate.farm)).toBe(false)
  expect(areFriends).toHaveBeenCalledTimes(2)
})
