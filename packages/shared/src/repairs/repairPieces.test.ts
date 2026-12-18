import { describe, expect, it } from 'vitest'
import { defaultStarterLook } from '../account'
import { CollisionGrid } from '../collision/CollisionGrid'
import { REPAIR_ID } from '../constants/repairs'
import type { GameMap } from '../maps/GameMap'
import { createPlayerDoc } from '../player/createPlayerDoc'
import { blockFarmGround } from '../wilds/wildCollision'
import {
  BRIDGE_ZONE_KIND,
  isBridgeOpen,
  parseRepairsView,
  repairFrame,
  repairOfFrame,
  repairsView,
} from './repairPieces'

describe('repair pieces', () => {
  it('names the repair of each look and the look of each level', () => {
    expect(repairOfFrame('casinha-cachorro_quebrada')).toBe(REPAIR_ID.casinha)
    expect(repairOfFrame('ponte_restaurada')).toBe(REPAIR_ID.ponte)
    expect(repairOfFrame('casa-pedra')).toBeUndefined()
    expect(repairFrame(REPAIR_ID.ponte, 0)).toBe('ponte_ruina')
    expect(repairFrame(REPAIR_ID.ponte, 1)).toBe('ponte_restaurada')
  })

  it('shows the levels reached and the repair whose job runs', () => {
    const doc = createPlayerDoc({
      id: 'owner',
      look: defaultStarterLook('mulher'),
      farm: { name: 'Sítio', biome: 'campo', world: { x: 0, y: 0 } },
      spawn: { mapId: 'farm', x: 1, y: 1 },
      now: 0,
    })
    doc.repairs = { casinha: 1 }
    doc.builds = [
      { id: 1, what: { repair: REPAIR_ID.ponte, level: 1 }, place: null, startedAt: 0, readyAt: 100, helpers: [] },
    ]
    expect(repairsView(doc, 50)).toEqual({ levels: { casinha: 1 }, working: REPAIR_ID.ponte })
    expect(repairsView(doc, 100).working).toBeNull()
    expect(parseRepairsView(JSON.stringify(repairsView(doc, 50)))).toEqual(repairsView(doc, 50))
    expect(parseRepairsView('not json')).toEqual({ levels: {}, working: null })
  })

  it("blocks the bridge's deck until the bridge is mended", () => {
    const deck = [
      { x: 1, y: 1 },
      { x: 3, y: 1 },
      { x: 3, y: 2 },
      { x: 1, y: 2 },
    ]
    const map = {
      blockers: [],
      pieces: [],
      zones: [{ name: 'ponte', kind: BRIDGE_ZONE_KIND, area: deck }],
    } as unknown as GameMap
    const grid = new CollisionGrid(4, 4)
    blockFarmGround(grid, map, () => ({ cleared: false, at: null }), [], [], isBridgeOpen({}))
    expect(grid.isBlockedAt(2, 1.5)).toBe(true)
    blockFarmGround(grid, map, () => ({ cleared: false, at: null }), [], [], isBridgeOpen({ ponte: 1 }))
    expect(grid.isBlockedAt(2, 1.5)).toBe(false)
  })
})
