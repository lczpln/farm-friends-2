import { describe, expect, it } from 'vitest'
import { defaultStarterLook } from '../account'
import { settleBuilds, startBuild } from '../builds/builds'
import { BUILD_ID } from '../constants/builds'
import { createPlayerDoc } from '../player/createPlayerDoc'
import { BRAZIL_UTC_OFFSET_MS } from '../time/brazilTime'
import { addItem } from '../inventory/inventory'
import { orderRepair } from './repairs'

const at = (hour: number) => Date.UTC(2026, 11, 10, hour) - BRAZIL_UTC_OFFSET_MS
function farm() {
  return createPlayerDoc({
    id: 'owner',
    look: defaultStarterLook('mulher'),
    farm: { name: 'Sítio', biome: 'campo', world: { x: 0, y: 0 } },
    spawn: { mapId: 'farm', x: 1, y: 1 },
    now: at(10),
  })
}

describe('repair deliveries', () => {
  it('finishes a 10h casinha at noon and keeps one celebration for the returning owner', () => {
    const doc = farm()
    doc.progress.level = 8
    doc.wallet.reis = 3500
    addItem(doc.inventory, 'lenha', 30, 0)
    expect(orderRepair(doc, 'casinha', at(10), true)).toBeNull()
    expect(settleBuilds(doc, at(12) - 1)).toEqual([])
    expect(doc.buildDeliveries ?? []).toEqual([])
    const [done] = settleBuilds(doc, at(12))
    expect(doc.repairs.casinha).toBe(1)
    expect(done?.what).toEqual({ repair: 'casinha', level: 1 })
    expect(settleBuilds(doc, at(18))).toEqual([])
    expect(doc.buildDeliveries).toEqual([done])
  })
  it('never blocks later deliveries with an absent bridge or greenhouse interior', () => {
    const doc = farm()
    for (const what of [
      { repair: 'ponte', level: 1 },
      { repair: 'estufa', level: 2 },
      { repair: 'bica', level: 1 },
    ] as const) {
      expect(startBuild(doc, what, null, at(5))).toBeNull()
      settleBuilds(doc, at(19))
    }
    expect(doc.repairs).toMatchObject({ ponte: 1, estufa: 2, bica: 1 })
    expect(doc.buildDeliveries?.map((job) => job.what)).toEqual([{ repair: 'bica', level: 1 }])
  })
  it('celebrates a coop that grew again before its owner came home once, at the size it stands', () => {
    const doc = farm()
    const place = { x: 9, y: 20 }
    startBuild(doc, { repair: 'casinha', level: 1 }, null, at(5))
    settleBuilds(doc, at(19))
    for (const [day, what] of [BUILD_ID.coop4, BUILD_ID.coop8].entries()) {
      startBuild(doc, what, place, at(24 * (day * 3 + 1) + 5))
      settleBuilds(doc, at(24 * (day * 3 + 4)))
    }
    expect(doc.buildDeliveries?.map((job) => job.what)).toEqual([{ repair: 'casinha', level: 1 }, BUILD_ID.coop8])
  })
})
