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
import { machineJob, storeDecoration } from '../layout/decoration'
import { INTERIOR_MAP, MAP_ID } from '../maps/mapIds'
import { createPlayerDoc } from '../player/createPlayerDoc'
import { cloneDoc } from '../player/PlayerDoc'
import { parsePlayerCommand } from './farmCommand'
import { collectCheese, pressMilk } from './press'

const morning = Date.parse('2026-12-21T08:00:00-03:00')
const noon = Date.parse('2026-12-21T12:00:00-03:00')
const { leiteCabra, leiteVaca, queijo, queijoCabra } = BARN_ITEM_ID

function player() {
  const doc = createPlayerDoc({
    id: 'owner',
    look: defaultStarterLook('mulher'),
    farm: { name: 'Sítio', biome: 'campo', world: { x: 0, y: 0 } },
    spawn: { mapId: MAP_ID.farm, x: 1, y: 1 },
    now: morning,
  })
  const id = doc.layout.nextPlacedId++
  doc.layout.placed.push({ id, frame: 'prensa', map: MAP_ID.farm, position: { x: 1, y: 2 } })
  return { doc, id }
}

describe('cheese press (#246)', () => {
  it('rejects forged quality, unrelated items and invalid placement ids at the protocol boundary', () => {
    const { id } = player()
    const valid = { type: 'prensar', press: id, milk: leiteCabra, tier: 3 }
    expect(parsePlayerCommand(valid)).toEqual(valid)
    expect(parsePlayerCommand({ ...valid, tier: 4 })).toBeNull()
    expect(parsePlayerCommand({ ...valid, tier: 1.5 })).toBeNull()
    expect(parsePlayerCommand({ ...valid, milk: queijo })).toBeNull()
    expect(parsePlayerCommand({ type: 'pegarQueijo', press: 0 })).toBeNull()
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
    expect(pressMilk(doc, id, milk, tier, morning)).toBeNull()
    expect(countOf(doc.inventory, milk, tier)).toBe(1)
    const saved = cloneDoc(doc)
    const piece = saved.layout.placed[0]!
    expect(machineJob(piece)).toEqual({ milk, tier, startedAt: morning, readyAt: noon })
    expect(pressMilk(saved, id, milk, tier, morning)).toBe(FARM_REFUSAL.machineBusy)
    expect(collectCheese(saved, id, noon - 1)).toBe(FARM_REFUSAL.tooSoon)
    expect(pressMilk(saved, id, milk, tier, noon)).toBe(FARM_REFUSAL.machineBusy)
    expect(saved).toEqual(doc)
    expect(collectCheese(saved, id, noon)).toBeNull()
    expect(machineJob(piece)).toBeNull()
    expect(collectCheese(saved, id, noon)).toBe(FARM_REFUSAL.nothingToHarvest)
    expect(countOf(saved.inventory, product, tier)).toBe(1)
    expect(saved.energy).toEqual(energy)
  })

  it('runs independent batches by placement and only allows work in the current area', () => {
    const { doc, id } = player()
    const other = doc.layout.nextPlacedId++
    doc.layout.placed.push({ id: other, frame: 'prensa', map: INTERIOR_MAP.house, position: { x: 2, y: 2 } })
    addItem(doc.inventory, leiteVaca, 1)
    addItem(doc.inventory, leiteCabra, 1, 2)
    expect(pressMilk(doc, id, leiteVaca, 0, morning)).toBeNull()
    expect(pressMilk(doc, other, leiteCabra, 2, morning)).toBe(FARM_REFUSAL.locked)
    doc.location.mapId = INTERIOR_MAP.house
    expect(pressMilk(doc, other, leiteCabra, 2, morning + 1)).toBeNull()
    expect(collectCheese(doc, id, noon)).toBe(FARM_REFUSAL.locked)
    expect(collectCheese(doc, other, noon)).toBe(FARM_REFUSAL.tooSoon)
    expect(collectCheese(doc, other, noon + 1)).toBeNull()
    doc.location.mapId = MAP_ID.farm
    expect(collectCheese(doc, id, noon + 1)).toBeNull()
    expect(countOf(doc.inventory, queijo)).toBe(1)
    expect(countOf(doc.inventory, queijoCabra, 2)).toBe(1)
  })

  it('blocks Guardar through the night and until the finished batch is collected (#260)', () => {
    const { doc, id } = player()
    const ground = new Ground(new GroundTileset(makeTestTilesetData(Object.values(GROUND_TERRAIN))), 6, 6)
    const start = Date.parse('2026-12-21T22:00:00-03:00')
    const end = Date.parse('2026-12-22T02:00:00-03:00')
    addItem(doc.inventory, leiteVaca, 1)
    expect(pressMilk(doc, id, leiteVaca, 0, start)).toBeNull()
    expect(storeDecoration({ doc, ground, now: start }, id)).toBe(FARM_REFUSAL.machineBusy)
    expect(storeDecoration({ doc, ground, now: end }, id)).toBe(FARM_REFUSAL.machineBusy)
    expect(collectCheese(doc, id, end)).toBeNull()
    expect(storeDecoration({ doc, ground, now: end }, id)).toBeNull()
    expect(countOf(doc.inventory, 'prensa')).toBe(1)
    expect(countOf(doc.inventory, queijo)).toBe(1)
  })

  it('preserves a ready batch until the cheese fits, including in a partial stack', () => {
    const { doc, id } = player()
    addItem(doc.inventory, leiteVaca, 1)
    expect(pressMilk(doc, id, leiteVaca, 0, morning)).toBeNull()
    addItem(doc.inventory, queijo, INVENTORY.stackMax * (INVENTORY.bagSlots - doc.inventory.length))
    const saved = cloneDoc(doc)
    expect(collectCheese(doc, id, noon)).toBe(FARM_REFUSAL.bagFull)
    expect(doc).toEqual(saved)
    doc.inventory.at(-1)!.qty--
    expect(collectCheese(doc, id, noon)).toBeNull()
    expect(doc.inventory).toEqual(saved.inventory)
  })

  it('never consumes another item, tier or a bucket meant for another machine', () => {
    const { doc, id } = player()
    addItem(doc.inventory, leiteVaca, 1, 3)
    addItem(doc.inventory, queijo, 1)
    const saved = cloneDoc(doc)
    expect(pressMilk(doc, id, queijo, 0, morning)).toBe(FARM_REFUSAL.notEnoughItems)
    expect(pressMilk(doc, id, leiteVaca, 0, morning)).toBe(FARM_REFUSAL.notEnoughItems)
    expect(pressMilk(doc, id + 1, leiteVaca, 3, morning)).toBe(FARM_REFUSAL.locked)
    expect(doc).toEqual(saved)
    doc.layout.placed[0]!.frame = 'moedor'
    expect(pressMilk(doc, id, leiteVaca, 3, morning)).toBe(FARM_REFUSAL.locked)
    expect(doc.inventory).toEqual(saved.inventory)
  })
})
