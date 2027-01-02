import {
  barnStations,
  coopStations,
  FARM_PIECE,
  INTERIOR_MAP,
  WILD_FRAME,
  WORKBENCH_FRAME,
  type CommandOutcome,
  type GameMap,
  type PlayerCommand,
} from '@ff2/shared'
import { beforeAll, describe, expect, it } from 'vitest'
import { beginningOf, deedOf, type DeedScene } from './farmDeeds'
import { newLayoutFarm } from './farmLayoutFixture'
import { loadFarmWorlds, type FarmWorlds } from './farmWorld'
import { loadWorldMaps, type WorldMaps } from './worldMaps'

const HEN = 21
const COW = 42
const PRESS = 9
const SIZE = 8
const AT = { x: 3.5, y: 4.5 }

let worlds: FarmWorlds
let maps: WorldMaps
beforeAll(async () => {
  worlds = await loadFarmWorlds()
  maps = await loadWorldMaps(worlds.byFile('farm').map)
})

describe('what the others see of an owner at work', () => {
  const sceneIn = (map: GameMap): DeedScene => ({
    doc: newLayoutFarm(worlds, 'farm').doc,
    map,
    standsAt: { x: 20, y: 20 },
    workFootOf: () => AT,
  })
  const seen = (command: unknown, scene: DeedScene, outcome: unknown = {}) =>
    deedOf(command as PlayerCommand, scene)?.(outcome as CommandOutcome)

  it('tells every cell a tool worked, or the one that was meant', () => {
    const yard = sceneIn(worlds.byFile('farm').map)
    const worked = [
      { u: 20, v: 20 },
      { u: 21, v: 20 },
    ]
    expect(seen({ type: 'till', u: 20, v: 20 }, yard, { worked })).toMatchObject({ action: 'till', cells: worked })
    for (const type of ['water', 'plant'])
      expect(seen({ type, u: 20, v: 20 }, yard)).toMatchObject({ action: type, cells: [{ u: 20, v: 20 }] })
  })

  it('tells which crop came out of the ground, not how many', () => {
    const yard = sceneIn(worlds.byFile('farm').map)
    const harvest = { itemId: 'cenoura', qty: 4 }
    const told = seen({ type: 'harvest', u: 20, v: 20 }, yard, { harvest })
    expect(told).toEqual({ action: 'harvest', at: { x: 20.5, y: 20.5 }, cells: [{ u: 20, v: 20 }], itemId: 'cenoura' })
  })

  it('tells weeds that are cut from twigs that are picked up', () => {
    const yard = sceneIn(worlds.byFile('farm').map)
    const cut = (stage: string) => ({ cut: { pieceId: 5, stage, felled: true, standing: null } })
    const command = { type: 'cut', pieceId: 5 }
    expect(seen(command, yard, cut(WILD_FRAME.weeds))).toMatchObject({ action: 'cut', at: AT, isLast: true })
    expect(seen(command, yard, cut('gravetos'))).toMatchObject({ action: 'gather', at: AT })
    // A fruit tree is picked by hand while ripe, and taken out with the axe otherwise.
    expect(seen(command, yard, cut('laranjeira'))).toMatchObject({ action: 'gather' })
    expect(seen(command, yard, cut('laranjeira_muda'))).toMatchObject({ action: 'chop' })
  })

  it('places the well and the chest where they stand in the yard', () => {
    const yard = sceneIn(worlds.byFile('farm').map)
    const standing = (name: string) => yard.map.pieces.find(({ piece }) => piece === name)!
    const well = standing(FARM_PIECE.well)
    const chest = standing(FARM_PIECE.chest)
    expect(seen({ type: 'refill' }, yard)).toEqual({ action: 'refill', at: well.position, pieceId: well.id })
    expect(seen({ type: 'guardarIguais' }, yard)).toMatchObject({ action: 'useChest', pieceId: chest.id })
  })

  it('names an animal by its place in the building, with what was taken from it', () => {
    const coop = sceneIn(maps.coops[SIZE])
    coop.doc.coop.hens = [{ id: 1 }, { id: HEN }] as typeof coop.doc.coop.hens
    const { feeder, nest } = coopStations(SIZE)[1]!
    expect(seen({ type: 'alimentar', target: { coop: HEN } }, coop)).toMatchObject({ at: feeder, pieceId: 1 })
    expect(seen({ type: 'pegarOvo', hen: HEN }, coop)).toMatchObject({ at: nest, pieceId: 1, itemId: 'ovo' })

    const barn = sceneIn(maps.barns[SIZE])
    barn.doc.barn.animals = [{ id: COW, kind: 'cabra', stall: 3 }] as typeof barn.doc.barn.animals
    const { position } = barnStations(SIZE)[3]!
    const milked = { action: 'milk', at: position, pieceId: 3, itemId: 'leite-cabra' }
    expect(seen({ type: 'ordenhar', animal: COW }, barn)).toMatchObject(milked)
  })

  it('shows a milking from its start, only where there is milk', () => {
    const barn = sceneIn(maps.barns[SIZE])
    const cow = { id: COW, kind: 'vaca', stall: 0, milk: 1 as number | null }
    barn.doc.barn.animals = [cow] as typeof barn.doc.barn.animals
    const milking = { type: 'ordenhar', animal: COW } as const
    expect(beginningOf(milking, barn)).toEqual(seen(milking, barn))
    cow.milk = null
    expect(beginningOf(milking, barn)).toBeUndefined()
  })

  it('reads the cheese before it leaves the press', () => {
    const press = { id: PRESS, piece: 'prensa', position: AT, footprint: [] } as unknown as GameMap['pieces'][number]
    const room = sceneIn({ ...maps.houses[INTERIOR_MAP.house], pieces: [press] })
    const job = { itemId: 'leite-vaca', tier: 1 as const, startedAt: 0, readyAt: 1 }
    const placed = { id: PRESS, frame: 'prensa', map: INTERIOR_MAP.house, position: AT, batch: job }
    room.doc.location.mapId = INTERIOR_MAP.house
    room.doc.layout.placed = [placed] as typeof room.doc.layout.placed
    const told = deedOf({ type: 'pegarDaMaquina', placed: PRESS }, room)
    placed.batch = null as never
    expect(told?.({} as CommandOutcome)).toMatchObject({ action: 'emptyMachine', at: AT, itemId: 'queijo' })
  })

  it('shows the fruit going in the nursery and the sapling coming out', () => {
    const yard = sceneIn(worlds.byFile('farm').map)
    expect(seen({ type: 'fazerMuda', fruit: 'fruta-laranja', quality: 0 }, yard)).toMatchObject({
      action: 'sowNursery',
      itemId: 'fruta-laranja',
    })
    expect(seen({ type: 'pegarMuda', sapling: 'muda-laranjeira' }, yard)).toMatchObject({
      action: 'takeSapling',
      itemId: 'muda-laranjeira',
    })
  })
  it('tells the corn that goes in the monjolo and the flour that comes out', () => {
    const yard = sceneIn(worlds.byFile('farm').map)
    expect(seen({ type: 'moerMilho', quality: 0 }, yard)).toMatchObject({ action: 'millCorn', itemId: 'milho' })
    expect(seen({ type: 'pegarFuba' }, yard)).toMatchObject({ action: 'takeFlour', itemId: 'fuba' })
  })

  it('shows the wood laid on the workbench and the machine taken off it', () => {
    const yard = sceneIn(worlds.byFile('farm').map)
    const pieces = [...yard.map.pieces, { id: 900, piece: WORKBENCH_FRAME, position: AT }]
    const scene = { ...yard, map: { ...yard.map, pieces } as typeof yard.map }
    const atBench = { at: AT, pieceId: 900 }
    const craft = { type: 'construirMaquina', machine: 'moedor' } as const
    expect(seen(craft, scene)).toEqual({ ...atBench, action: 'craftMachine', itemId: 'lenha' })
    scene.doc.bench = { machine: 'moedor', startedAt: 0, readyAt: 1 }
    const tell = deedOf({ type: 'pegarMaquina' }, scene)
    scene.doc.bench = null
    expect(tell?.({ refusal: null })).toEqual({ ...atBench, action: 'takeMachine', itemId: 'moedor' })
  })

  it('shows the ingredient at the oven and remembers the dish before collection clears the batch', () => {
    const yard = sceneIn(worlds.byFile('farm').map)
    const oven = yard.map.pieces.find(({ piece }) => piece === FARM_PIECE.forno)!
    const atOven = { at: oven.position, pieceId: oven.id }
    const batch = { product: 'doce-de-abobora', quality: 1 } as const
    expect(seen({ type: 'assar', ...batch }, yard)).toEqual({ ...atOven, action: 'bake', itemId: 'abobora' })
    yard.doc.cooking.oven.dishes = [
      { product: 'milho-assado', quality: 0, startedAt: 0, readyAt: 1 },
      { ...batch, startedAt: 1, readyAt: 2 },
    ]
    const tell = deedOf({ type: 'retirarFornada', startedAt: 1 }, yard)
    yard.doc.cooking.oven.dishes = []
    expect(tell?.({ refusal: null })).toEqual({ ...atOven, action: 'takeBatch', itemId: batch.product })
    // Eaten turned to whoever is watching: a step along both axes of the ground goes straight down the screen.
    const eaten = { action: 'eat', at: { x: 21, y: 21 }, itemId: batch.product }
    expect(seen({ type: 'comerFornada', ...batch }, yard)).toEqual(eaten)
  })

  it('says nothing of what shows nothing in the world', () => {
    expect(seen({ type: 'readNote' }, sceneIn(worlds.byFile('farm').map))).toBeUndefined()
  })
})
