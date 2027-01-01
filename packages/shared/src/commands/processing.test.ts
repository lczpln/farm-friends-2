import { describe, expect, it } from 'vitest'
import { defaultStarterLook } from '../account'
import { INVENTORY } from '../constants/inventory'
import { FARM_REFUSAL } from '../farming/plots'
import { GROUND_TERRAIN } from '../ground/constants'
import { Ground } from '../ground/Ground'
import { GroundTileset } from '../ground/GroundTileset'
import { makeTestTilesetData } from '../ground/testTileset'
import { addItem, countOf } from '../inventory/inventory'
import { BARN_ITEM_ID } from '../items/barn'
import { itemInfo } from '../items/catalogue'
import { COOP_ITEM_ID } from '../items/coop'
import { machineJob, storeDecoration } from '../layout/decoration'
import { INTERIOR_MAP, MAP_ID } from '../maps/mapIds'
import { createPlayerDoc } from '../player/createPlayerDoc'
import { cloneDoc } from '../player/PlayerDoc'
import { parsePlayerCommand } from './farmCommand'
import { emptyMachine, fillMachine } from './processing'

const morning = Date.parse('2026-12-21T08:00:00-03:00')
const noon = Date.parse('2026-12-21T12:00:00-03:00')
const { leiteCabra, leiteVaca, queijo, queijoCabra } = BARN_ITEM_ID

function player(frame = 'prensa') {
  const doc = createPlayerDoc({
    id: 'owner',
    look: defaultStarterLook('mulher'),
    farm: { name: 'Sítio', biome: 'campo', world: { x: 0, y: 0 } },
    spawn: { mapId: MAP_ID.farm, x: 1, y: 1 },
    now: morning,
  })
  const id = doc.layout.nextPlacedId++
  doc.layout.placed.push({ id, frame, map: MAP_ID.farm, position: { x: 1, y: 2 } })
  return { doc, id }
}

describe('machines that turn one thing into another (#246, #955)', () => {
  it('rejects forged quality, unrelated items and invalid placement ids at the protocol boundary', () => {
    const { id } = player()
    const valid = { type: 'porNaMaquina', placed: id, itemId: leiteCabra, tier: 3 }
    expect(parsePlayerCommand(valid)).toEqual(valid)
    expect(parsePlayerCommand({ ...valid, tier: 4 })).toBeNull()
    expect(parsePlayerCommand({ ...valid, tier: 1.5 })).toBeNull()
    expect(parsePlayerCommand({ ...valid, itemId: queijo })).toBeNull()
    expect(parsePlayerCommand({ type: 'pegarDaMaquina', placed: 0 })).toBeNull()
  })

  it.each([
    [leiteCabra, 3, queijoCabra],
    [leiteVaca, 0, queijo],
    [leiteVaca, 2, queijo],
    [leiteCabra, 1, queijoCabra],
  ] as const)('turns one %s tier %i into %s at exactly noon, even across reload', (milk, tier, product) => {
    const { doc, id } = player()
    const energy = cloneDoc(doc.energy)
    addItem(doc.inventory, milk, 2, tier)
    expect(fillMachine(doc, id, milk, tier, morning)).toBeNull()
    expect(countOf(doc.inventory, milk, tier)).toBe(1)
    const saved = cloneDoc(doc)
    const piece = saved.layout.placed[0]!
    expect(machineJob(piece)).toEqual({ itemId: milk, tier, startedAt: morning, readyAt: noon })
    expect(fillMachine(saved, id, milk, tier, morning)).toBe(FARM_REFUSAL.machineBusy)
    expect(emptyMachine(saved, id, noon - 1)).toBe(FARM_REFUSAL.tooSoon)
    expect(fillMachine(saved, id, milk, tier, noon)).toBe(FARM_REFUSAL.machineBusy)
    expect(saved).toEqual(doc)
    expect(emptyMachine(saved, id, noon)).toBeNull()
    expect(machineJob(piece)).toBeNull()
    expect(emptyMachine(saved, id, noon)).toBe(FARM_REFUSAL.nothingToHarvest)
    expect(countOf(saved.inventory, product, tier)).toBe(1)
    expect(saved.energy).toEqual(energy)
  })

  it('turns one egg into mayonnaise of its stars in 3 hours, worth more than boiling it', () => {
    const { ovo, maionese } = COOP_ITEM_ID
    const { doc, id } = player('maioneseira')
    addItem(doc.inventory, ovo, 2, 3)
    addItem(doc.inventory, leiteVaca, 1, 3)
    expect(fillMachine(doc, id, leiteVaca, 3, morning)).toBe(FARM_REFUSAL.notEnoughItems)
    expect(fillMachine(doc, id, ovo, 3, morning)).toBeNull()
    expect(fillMachine(doc, id, ovo, 3, morning)).toBe(FARM_REFUSAL.machineBusy)
    const ready = Date.parse('2026-12-21T11:00:00-03:00')
    expect(emptyMachine(doc, id, ready - 1)).toBe(FARM_REFUSAL.tooSoon)
    expect(emptyMachine(doc, id, ready)).toBeNull()
    expect(countOf(doc.inventory, ovo, 3)).toBe(1)
    expect(countOf(doc.inventory, maionese, 3)).toBe(1)
    expect(itemInfo(maionese)!.sellPrice).toBeGreaterThan(itemInfo('ovo-cozido')!.sellPrice)
  })

  it('runs independent batches by placement and only allows work in the current area', () => {
    const { doc, id } = player()
    const other = doc.layout.nextPlacedId++
    doc.layout.placed.push({ id: other, frame: 'prensa', map: INTERIOR_MAP.house, position: { x: 2, y: 2 } })
    addItem(doc.inventory, leiteVaca, 1)
    addItem(doc.inventory, leiteCabra, 1, 2)
    expect(fillMachine(doc, id, leiteVaca, 0, morning)).toBeNull()
    expect(fillMachine(doc, other, leiteCabra, 2, morning)).toBe(FARM_REFUSAL.locked)
    doc.location.mapId = INTERIOR_MAP.house
    expect(fillMachine(doc, other, leiteCabra, 2, morning + 1)).toBeNull()
    expect(emptyMachine(doc, id, noon)).toBe(FARM_REFUSAL.locked)
    expect(emptyMachine(doc, other, noon)).toBe(FARM_REFUSAL.tooSoon)
    expect(emptyMachine(doc, other, noon + 1)).toBeNull()
    doc.location.mapId = MAP_ID.farm
    expect(emptyMachine(doc, id, noon + 1)).toBeNull()
    expect(countOf(doc.inventory, queijo)).toBe(1)
    expect(countOf(doc.inventory, queijoCabra, 2)).toBe(1)
  })

  it('blocks Guardar through the night and until the finished batch is collected (#260)', () => {
    const { doc, id } = player()
    const ground = new Ground(new GroundTileset(makeTestTilesetData(Object.values(GROUND_TERRAIN))), 6, 6)
    const start = Date.parse('2026-12-21T22:00:00-03:00')
    const end = Date.parse('2026-12-22T02:00:00-03:00')
    addItem(doc.inventory, leiteVaca, 1)
    expect(fillMachine(doc, id, leiteVaca, 0, start)).toBeNull()
    expect(storeDecoration({ doc, ground, now: start }, id)).toBe(FARM_REFUSAL.machineBusy)
    expect(storeDecoration({ doc, ground, now: end }, id)).toBe(FARM_REFUSAL.machineBusy)
    expect(emptyMachine(doc, id, end)).toBeNull()
    expect(storeDecoration({ doc, ground, now: end }, id)).toBeNull()
    expect(countOf(doc.inventory, 'prensa')).toBe(1)
    expect(countOf(doc.inventory, queijo)).toBe(1)
  })

  it('preserves a ready batch until the cheese fits, including in a partial stack', () => {
    const { doc, id } = player()
    addItem(doc.inventory, leiteVaca, 1)
    expect(fillMachine(doc, id, leiteVaca, 0, morning)).toBeNull()
    addItem(doc.inventory, queijo, INVENTORY.stackMax * (INVENTORY.bagSlots - doc.inventory.length))
    const saved = cloneDoc(doc)
    expect(emptyMachine(doc, id, noon)).toBe(FARM_REFUSAL.bagFull)
    expect(doc).toEqual(saved)
    doc.inventory.at(-1)!.qty--
    expect(emptyMachine(doc, id, noon)).toBeNull()
    expect(doc.inventory).toEqual(saved.inventory)
  })

  it('never consumes another item, tier or a bucket meant for another machine', () => {
    const { doc, id } = player()
    addItem(doc.inventory, leiteVaca, 1, 3)
    addItem(doc.inventory, queijo, 1)
    const saved = cloneDoc(doc)
    expect(fillMachine(doc, id, queijo, 0, morning)).toBe(FARM_REFUSAL.notEnoughItems)
    expect(fillMachine(doc, id, leiteVaca, 0, morning)).toBe(FARM_REFUSAL.notEnoughItems)
    expect(fillMachine(doc, id + 1, leiteVaca, 3, morning)).toBe(FARM_REFUSAL.locked)
    expect(doc).toEqual(saved)
    doc.layout.placed[0]!.frame = 'moedor'
    expect(fillMachine(doc, id, leiteVaca, 3, morning)).toBe(FARM_REFUSAL.locked)
    expect(doc.inventory).toEqual(saved.inventory)
  })
})
