import { describe, expect, it } from 'vitest'
import { defaultStarterLook } from '../account'
import { CRAFT_IDS, NEWBIE_STEAL_PROTECTION_DAYS, START_ENERGY_MAX } from '../constants/player'
import { DAY_MS } from '../constants/time'
import { DocVersionError } from '../docs/upgradeDoc'
import { createPlayerDoc } from './createPlayerDoc'
import { PLAYER_DOC_VERSION } from './PlayerDoc'
import { upgradePlayerDoc } from './upgradePlayerDoc'

const NOW = Date.UTC(2026, 11, 6, 12)

function newDoc() {
  return createPlayerDoc({
    id: 'user-1',
    look: defaultStarterLook('mulher'),
    farm: { name: 'Sítio da Serra', biome: 'serra', world: { x: 10, y: 20 } },
    spawn: { mapId: 'farm', x: 4, y: 6 },
    now: NOW,
  })
}

describe('createPlayerDoc', () => {
  it('starts at the current version with full energy, level 1 and every craft', () => {
    const doc = newDoc()
    expect(doc.v).toBe(PLAYER_DOC_VERSION)
    expect(doc.energy).toEqual({ current: START_ENERGY_MAX, max: START_ENERGY_MAX, updatedAt: NOW, sleep: null })
    expect(doc.progress.level).toBe(1)
    expect(Object.keys(doc.crafts).sort()).toEqual([...CRAFT_IDS].sort())
    expect(doc.reputation).toBe(0)
  })

  it('protects a new player from stealing for their first days', () => {
    expect(newDoc().steal.protectedUntil).toBe(NOW + NEWBIE_STEAL_PROTECTION_DAYS * DAY_MS)
  })

  it('survives a JSON round trip unchanged, as JSONB storage needs', () => {
    const doc = newDoc()
    expect(JSON.parse(JSON.stringify(doc))).toEqual(doc)
  })
})

describe('upgradePlayerDoc', () => {
  it('reads a stored current doc as is', () => {
    const stored: unknown = JSON.parse(JSON.stringify(newDoc()))
    expect(upgradePlayerDoc(stored)).toEqual(newDoc())
  })

  it('upgrades a version 1 doc: no line in the water and an empty album', () => {
    const v1: Record<string, unknown> = { ...newDoc(), v: 1 }
    delete v1.fishing
    expect(upgradePlayerDoc(v1)).toEqual(newDoc())
  })

  it('refuses a doc from a newer server', () => {
    expect(() => upgradePlayerDoc({ ...newDoc(), v: PLAYER_DOC_VERSION + 1 })).toThrow(DocVersionError)
  })
})
