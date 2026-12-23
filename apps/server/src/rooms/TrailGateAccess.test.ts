import { expect, it, vi } from 'vitest'
import { samplePlayerDoc } from '../testing/fixtures'
import { TrailGateAccess } from './TrailGateAccess'

it('checks friendship at the same gate after acceptance and refuses a missing owner (#337)', async () => {
  const doc = samplePlayerDoc('bia')
  const players = new Map([[doc.id, doc]])
  const gate = { ownerId: doc.id, farm: doc.farm.name, biome: doc.farm.biome, createdAt: doc.createdAt }
  const areFriends = vi.fn().mockResolvedValueOnce(false).mockResolvedValueOnce(true)
  const access = new TrailGateAccess({ getPlayer: (id) => players.get(id) }, { areFriends }, [gate])
  expect(await access.canVisit('lu', 'unknown')).toBe(false)
  expect(await access.canVisit('lu', gate.farm)).toBe(false)
  expect(await access.canVisit('lu', gate.farm)).toBe(true)
  expect(areFriends).toHaveBeenCalledWith('lu', 'bia')
  players.delete(doc.id)
  expect(await access.canVisit('lu', gate.farm)).toBe(false)
  expect(areFriends).toHaveBeenCalledTimes(2)
})
