import { createPlayerDoc, defaultStarterLook, MAP_ID } from '@ff2/shared'
import { it, expect } from 'vitest'
import { ACTION } from '../constants/interaction'
import { machineActions } from './machineActions'

it('locks only the working press and keeps its countdown in both edit captions', () => {
  const doc = createPlayerDoc({
    id: 'owner',
    look: defaultStarterLook('mulher'),
    farm: { name: 'Sítio', biome: 'campo', world: { x: 0, y: 0 } },
    spawn: { mapId: MAP_ID.farm, x: 1, y: 1 },
    now: 0,
  })
  const id = doc.layout.nextPlacedId++
  const readyAt = 80 * 60000
  doc.layout.placed.push({
    id,
    frame: 'prensa',
    map: MAP_ID.farm,
    position: { x: 5.5, y: 5.5 },
    batch: { itemId: 'leite-vaca', tier: 0, startedAt: 0, readyAt },
  })
  for (const action of [ACTION.move, ACTION.storeDecoration]) {
    expect(machineActions(doc, id, 0)[action]).toEqual({ locked: true, caption: { text: '1h 20' } })
    expect(machineActions(doc, id, readyAt)[action]).toEqual({ locked: true, caption: { text: 'Pronto' } })
    expect(machineActions(doc, id + 1, 0)[action]).toBeUndefined()
  }
})
