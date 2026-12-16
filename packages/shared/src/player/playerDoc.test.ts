import { describe, expect, it } from 'vitest'
import { defaultStarterLook } from '../account'
import { CRAFT_IDS, NEWBIE_STEAL_PROTECTION_DAYS, START_ENERGY_MAX, STARTING_REIS } from '../constants/player'
import { DAY_MS } from '../constants/time'
import { createPlayerDoc } from './createPlayerDoc'
import { PLAYER_DOC_VERSION } from './PlayerDoc'
import { upgradePlayerDoc } from './upgradePlayerDoc'
import { GROWN_WILD_FIRST_ID } from '../wilds/wildIds'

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
    expect(doc.wallet.reis).toBe(STARTING_REIS)
    expect(doc.wallet.reis).toBe(50)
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
  it('upgrades a version 1 doc: no line in the water and an empty album', () => {
    const v1: Record<string, unknown> = { ...newDoc(), v: 1 }
    delete v1.fishing
    expect(upgradePlayerDoc(v1)).toEqual(newDoc())
  })

  it('upgrades a version 2 doc: nothing cut yet and a wooden foice', () => {
    const doc = newDoc()
    const tiers: Partial<typeof doc.tools.tiers> = { ...doc.tools.tiers }
    delete tiers.foice
    const v2: Record<string, unknown> = { ...doc, v: 2, clearedPieces: [], tools: { ...doc.tools, tiers } }
    delete v2.wilds
    expect(upgradePlayerDoc(v2)).toEqual(doc)
  })

  it('upgrades a version 3 doc: an old payout counts as told, with no items', () => {
    const doc = newDoc()
    doc.shipping.lastPayout = { day: 20431, reis: 300, items: [], seen: true }
    const v3: Record<string, unknown> = {
      ...doc,
      v: 3,
      shipping: { ...doc.shipping, lastPayout: { day: 20431, reis: 300 } },
    }
    expect(upgradePlayerDoc(v3)).toEqual(doc)
  })

  it('upgrades a version 4 doc: every wild thing stands at the map spot (at: null)', () => {
    const doc = newDoc()
    doc.wilds[7] = { stage: null, hits: 0, regrowAt: 99, at: null }
    const v4: Record<string, unknown> = { ...doc, v: 4, wilds: { 7: { stage: null, hits: 0, regrowAt: 99 } } }
    expect(upgradePlayerDoc(v4)).toEqual(doc)
  })

  it('upgrades a version 5 doc: cassava, sugarcane and coffee are paid into the purse once, with a letter', () => {
    const doc = newDoc()
    const grown = { tilled: true, wetUntil: 0, crop: { cropId: 'cana', plantedAt: 1, grownMs: 0, checkedAt: 1 } }
    const radish = { tilled: true, wetUntil: 0, crop: { cropId: 'rabanete', plantedAt: 1, grownMs: 0, checkedAt: 1 } }
    const v5: Record<string, unknown> = {
      ...doc,
      v: 5,
      inventory: [
        { itemId: 'semente-mandioca', quality: 0, qty: 2 },
        { itemId: 'cafe', quality: 0, qty: 3 },
        { itemId: 'milho', quality: 0, qty: 4 },
      ],
      shipping: { ...doc.shipping, items: [{ itemId: 'cana', quality: 1, qty: 1 }] },
      tiles: { '1,1': grown, '2,2': radish },
    }
    const upgraded = upgradePlayerDoc(v5)
    // 2 x 1,300 (seeds) + 3 x 550 (coffee) + 960 (sugarcane in the box) + 1,400 (the sugarcane seed in the ground)
    expect(upgraded.wallet.reis).toBe(doc.wallet.reis + 2600 + 1650 + 960 + 1400)
    expect(upgraded.inventory).toEqual([{ itemId: 'milho', quality: 0, qty: 4 }])
    expect(upgraded.shipping.items).toEqual([])
    expect(upgraded.tiles['1,1']).toEqual({ ...grown, crop: null })
    expect(upgraded.tiles['2,2']).toEqual(radish)
    expect(upgraded.mailbox.map((letter) => letter.id)).toEqual(['crops-after-beta'])
  })

  it('upgrades a version 5 doc with none of those crops without touching it', () => {
    const doc = newDoc()
    expect(upgradePlayerDoc({ ...doc, v: 5 })).toEqual(doc)
  })

  it('upgrades a version 6 doc: rocks start growing from the next time the farm is seen', () => {
    const v6: Record<string, unknown> = { ...newDoc(), v: 6 }
    delete v6.wildGrowth
    expect(upgradePlayerDoc(v6)).toEqual(newDoc())
    expect(newDoc().wildGrowth).toEqual({ drawnHour: null, nextId: GROWN_WILD_FIRST_ID })
  })
})
