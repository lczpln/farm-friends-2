import { describe, expect, it } from 'vitest'
import { defaultStarterLook } from '../account'
import { settleBuilds, workLeft } from '../builds/builds'
import { BUILD_ID } from '../constants/builds'
import { HOUR_MS } from '../constants/time'
import { FARM_REFUSAL } from '../farming/plots'
import { addItem, countOf, removeItem } from '../inventory/inventory'
import { createPlayerDoc } from '../player/createPlayerDoc'
import { BRAZIL_UTC_OFFSET_MS } from '../time/brazilTime'
import { isPlacedBuildId } from '../constants/construction'
import { isBarnBuildId } from '../constants/barn'
import { orderPlacedBuild } from './construction'

const now = Date.UTC(2026, 11, 10, 5) - BRAZIL_UTC_OFFSET_MS
const place = { x: 12, y: 20 }

describe.each([
  { what: BUILD_ID.coop4, from: 0, to: 4, nivel: 22, reis: 60_000, hours: 6, costs: { lenha: 60, pedra: 40 } },
  {
    what: BUILD_ID.coop8,
    from: 4,
    to: 8,
    nivel: 26,
    reis: 80_000,
    hours: 12,
    costs: { lenha: 80, pedra: 60, 'barra-cobre': 5 },
  },
  {
    what: BUILD_ID.coop12,
    from: 8,
    to: 12,
    nivel: 31,
    reis: 120_000,
    hours: 18,
    costs: { lenha: 100, pedra: 80, 'barra-prata': 5 },
  },
  { what: BUILD_ID.barn4, from: 0, to: 4, nivel: 30, reis: 150000, hours: 12, costs: { lenha: 120, pedra: 80 } },
  {
    what: BUILD_ID.barn8,
    from: 4,
    to: 8,
    nivel: 34,
    reis: 200000,
    hours: 18,
    costs: { lenha: 150, pedra: 100, 'barra-prata': 5 },
  },
  {
    what: BUILD_ID.barn12,
    from: 8,
    to: 12,
    nivel: 38,
    reis: 260000,
    hours: 24,
    costs: { lenha: 200, pedra: 120, 'barra-ouro': 5 },
  },
  { what: BUILD_ID.silo, from: 0, to: 0, nivel: 26, reis: 50_000, hours: 4, costs: { lenha: 80, pedra: 40 } },
] as const)('$what', ({ what, from, to, nivel, reis, hours, costs }) => {
  const building = isBarnBuildId(what) ? 'barn' : 'coop'
  function farm() {
    const doc = createPlayerDoc({
      id: 'owner',
      look: defaultStarterLook('mulher'),
      farm: { name: 'Sítio', biome: 'campo', world: { x: 0, y: 0 } },
      spawn: { mapId: 'farm', x: 1, y: 1 },
      now,
    })
    doc.progress.level = nivel
    doc.wallet.reis = reis + 1
    doc[building].size = from
    for (const [id, qty] of Object.entries(costs)) addItem(doc.inventory, id, qty + 1)
    return doc
  }

  function refused(doc: ReturnType<typeof farm>, reason: string) {
    const before = JSON.stringify(doc)
    expect(orderPlacedBuild(doc, what, place, now)).toBe(reason)
    expect(JSON.stringify(doc)).toBe(before)
  }

  it('pays once and changes the building only after the last working hour', () => {
    const doc = farm()
    expect(orderPlacedBuild(doc, what, place, now)).toBeNull()
    expect(doc.wallet.reis).toBe(1)
    for (const id of Object.keys(costs)) expect(countOf(doc.inventory, id)).toBe(1)
    const build = doc.builds[0]!
    expect(build).toMatchObject({ what, place })
    expect(workLeft(build, now)).toBe(hours * HOUR_MS)
    refused(doc, FARM_REFUSAL.workBusy)
    expect(settleBuilds(doc, build.readyAt - 1)).toEqual([])
    expect(doc[building].size).toBe(from)
    expect(doc.coop.silo.built).toBe(false)
    expect(settleBuilds(doc, build.readyAt)).toEqual([build])
    expect(doc[building].size).toBe(to)
    expect(doc.buildDeliveries).toEqual([build])
    expect(settleBuilds(doc, build.readyAt + 1)).toEqual([])
    expect(doc.buildDeliveries).toHaveLength(1)
    expect(doc.coop.silo.built).toBe(what === BUILD_ID.silo)
    refused(doc, FARM_REFUSAL.locked)
  })

  it('rejects a low level, insufficient funds or any missing material without partial payment', () => {
    const low = farm()
    low.progress.level--
    refused(low, FARM_REFUSAL.locked)
    const poor = farm()
    poor.wallet.reis -= 2
    refused(poor, FARM_REFUSAL.notEnoughMoney)
    for (const id of Object.keys(costs)) {
      const short = farm()
      removeItem(short.inventory, id, 2)
      refused(short, FARM_REFUSAL.notEnoughItems)
    }
  })

  it('rejects duplicate or out-of-order orders even when fully funded', () => {
    const doc = farm()
    if (what === BUILD_ID.silo) doc.coop.silo.built = true
    else doc[building].size = from === 0 ? 4 : 0
    refused(doc, FARM_REFUSAL.locked)
  })
})

it('only accepts coop, silo, workbench and barn building orders', () => {
  expect(isPlacedBuildId(BUILD_ID.workbench)).toBe(true)
  expect(isPlacedBuildId(BUILD_ID.silo)).toBe(true)
  expect(isPlacedBuildId(BUILD_ID.barn4)).toBe(true)
  for (const id of ['unknown', 'constructor', null, {}]) expect(isPlacedBuildId(id)).toBe(false)
})
