import {
  attachGardenBica,
  gardenBica,
  canExtendBica,
  canTouchDecoration,
  recordFence,
  GARDEN_START,
  waterBica,
  harvestPlot,
  plantSeed,
  waterPlot,
  cropById,
  PredictedFarm,
  GROUND_TERRAIN,
  gardenOrigin,
  GARDEN_STEPS,
  gardenFencePieces,
  gardenGate,
  fenceLines,
  inNextStepsWay,
  buyGardenStep,
  checkGardenPlacement,
  INVENTORY,
  BUILD_ID,
  cellsOfPiece,
  INTERIOR_MAP,
  pieceOf,
  HOUR_MS,
  buildCandidate,
  hasWorkbench,
  WORKBENCH_FRAME,
  MACHINE_IDS,
  confirmBuild,
  settleBuilds,
  addItem,
  countOf,
  PLACE_STEP_TILES,
  placeDecoration,
  storeDecoration,
  parsePlayerCommand,
  checkPlace,
  checkPlacement,
  FARM_COMMAND,
  FARM_MAP_FILES,
  FARM_PIECE,
  FARM_REFUSAL,
  freeGateSpot,
  gatePieces,
  buildNest,
  NEST,
  RARE_ID,
  growthGroundFor,
  guardDogBy,
  isLayoutEmpty,
  isMovablePiece,
  MAP_ID,
  movePiece,
  PLACE_REFUSAL,
  PLACED_PIECE_FIRST_ID,
  storeInChest,
  takeOutOfChest,
  withLayout,
  snappedPosition,
  type MapPiece,
  type PlacedPiece,
  type Vec2,
} from '@ff2/shared'
import { beforeAll, describe, expect, it } from 'vitest'
import { loadFarmWorlds, type FarmWorlds } from './farmWorld'
import { newLayoutFarm, pieceNamed, groundOf, NOON } from './farmLayoutFixture'

let worlds: FarmWorlds
beforeAll(async () => {
  worlds = await loadFarmWorlds()
})

const farmOn = (file: (typeof FARM_MAP_FILES)[number]) => newLayoutFarm(worlds, file)

/** A free grass spot in front of the house, clear of the gate, the garden and the wild things on both maps. */
const OPEN_SPOT: Vec2 = { x: 23, y: 32.5 }

describe.each(FARM_MAP_FILES)('moving pieces on %s (#257)', (file) => {
  it('builds one workbench for materials alone and enables it only after four working hours', () => {
    const farm = farmOn(file)
    const { doc } = farm
    const at = { x: 14.5, y: 26.5 }
    doc.wallet.reis = 0
    doc.progress.level = 21
    addItem(doc.inventory, 'lenha', 60)
    addItem(doc.inventory, 'pedra', 39)
    expect(confirmBuild(farm, BUILD_ID.workbench, at)).toBe(FARM_REFUSAL.locked)
    doc.progress.level = 22
    expect(confirmBuild(farm, BUILD_ID.workbench, at)).toBe(FARM_REFUSAL.notEnoughItems)
    addItem(doc.inventory, 'pedra', 1)
    expect(confirmBuild(farm, BUILD_ID.workbench, at)).toBeNull()
    expect(countOf(doc.inventory, 'lenha')).toBe(0)
    expect(countOf(doc.inventory, 'pedra')).toBe(0)
    expect(doc.wallet.reis).toBe(0)
    expect(doc.layout.placed[0]?.frame).toBe(WORKBENCH_FRAME)
    expect(hasWorkbench(doc)).toBe(false)
    expect(doc.builds[0]!.readyAt - farm.now).toBe(4 * HOUR_MS)
    settleBuilds(doc, doc.builds[0]!.readyAt)
    expect(hasWorkbench(doc)).toBe(true)
    const map = withLayout(farm.wilds.map!, doc.layout)
    const craft = { type: FARM_COMMAND.construirMaquina, machine: 'moedor' } as const
    expect(parsePlayerCommand(craft)).toEqual(craft)
    expect(parsePlayerCommand({ ...craft, machine: 'constructor' })).toBeNull()
    for (const cmd of [craft, { type: FARM_COMMAND.pegarMaquina } as const]) {
      expect(checkPlace(map, at, cmd)).toBeNull()
      expect(checkPlace(map, { x: 0, y: 0 }, cmd)).toBe(PLACE_REFUSAL.tooFar)
    }
    expect(storeDecoration(farm, doc.layout.placed[0]!.id)).toBe(FARM_REFUSAL.notMovable)
    expect(buildCandidate(farm, BUILD_ID.workbench, OPEN_SPOT).refusal).toBe(FARM_REFUSAL.spotTaken)
  })
  it.each(MACHINE_IDS)('places a crafted %s, blocks overlap and returns one to the bag', (id) => {
    const farm = farmOn(file)
    const { doc } = farm
    const first = doc.layout.nextPlacedId
    const command = { type: 'colocar', decoration: id, position: OPEN_SPOT }
    expect(parsePlayerCommand(command)).toEqual(command)
    addItem(doc.inventory, id, 2)
    expect(placeDecoration(farm, id, OPEN_SPOT)).toBeNull()
    const map = farm.wilds.map!
    const machine = pieceOf(map, doc.layout, { placed: first })!
    expect(machine.footprint.length).toBeGreaterThan(0)
    // A machine is local to one map even where an interior and the yard share tile coordinates.
    const inside = { ...doc.layout, placed: [{ ...doc.layout.placed[0]!, map: INTERIOR_MAP.house }] }
    expect(pieceOf(map, inside, { placed: first })).toBeUndefined()
    expect(pieceOf(map, inside, { placed: first }, INTERIOR_MAP.house)).toEqual(machine)
    expect(placeDecoration(farm, id, OPEN_SPOT)).toBe(FARM_REFUSAL.spotTaken)
    expect(countOf(doc.inventory, id)).toBe(1)
    expect(movePiece(farm, { placed: first }, { x: 14.5, y: 26.5 })).toBeNull()
    expect(storeDecoration(farm, first)).toBeNull()
    expect(storeDecoration(farm, first)).toBe(FARM_REFUSAL.notMovable)
    expect(countOf(doc.inventory, id)).toBe(2)
  })
  it('reserves the whole barn during work, then expands in place only where the larger footprint fits', () => {
    const farm = farmOn(file)
    const { doc } = farm
    const start = buildCandidate(farm, BUILD_ID.barn4, { x: 20.5, y: 25.5 }).piece.position,
      clear = { x: 14.5, y: 26.5 }
    doc.progress.level = 38
    doc.wallet.reis = 610000
    for (const [id, qty] of Object.entries({ lenha: 470, pedra: 300, 'barra-prata': 5, 'barra-ouro': 5 }))
      addItem(doc.inventory, id, qty)
    expect(confirmBuild(farm, BUILD_ID.barn4, null)).toBe(FARM_REFUSAL.notMovable)
    expect(confirmBuild({ ...farm, occupants: [start] }, BUILD_ID.barn4, start)).toBe(FARM_REFUSAL.spotTaken)
    expect(doc.wallet.reis).toBe(610000)
    expect(confirmBuild(farm, BUILD_ID.barn4, start)).toBeNull()
    const piece = doc.layout.placed[0]!
    const ref = { placed: piece.id }
    expect(piece).toMatchObject({ frame: 'celeiro-animais_4', position: start })
    expect(groundOf(farm).isBlockedAt(start.x + 1.8, start.y)).toBe(true)
    expect(movePiece(farm, ref, clear)).toBe(FARM_REFUSAL.workBusy)
    expect(doc.barn.size).toBe(0)
    settleBuilds(doc, doc.builds[0]!.readyAt)
    expect(doc.barn.size).toBe(4)
    expect(confirmBuild(farm, BUILD_ID.barn8, clear)).toBe(FARM_REFUSAL.notMovable)
    expect(confirmBuild({ ...farm, occupants: [{ x: start.x, y: start.y - 2.2 }] }, BUILD_ID.barn8, null)).toBe(
      FARM_REFUSAL.spotTaken,
    )
    expect(confirmBuild(farm, BUILD_ID.barn8, null)).toBeNull()
    expect(doc.layout.placed).toEqual([{ id: piece.id, frame: 'celeiro-animais_8', position: start, map: MAP_ID.farm }])
    settleBuilds(doc, doc.builds[0]!.readyAt)
    expect(confirmBuild(farm, BUILD_ID.barn12, null)).toBe(FARM_REFUSAL.spotTaken)
    expect(doc.wallet.reis).toBe(260000)
    expect(countOf(doc.inventory, 'barra-ouro')).toBe(5)
    expect(movePiece(farm, ref, clear)).toBeNull()
    expect(confirmBuild(farm, BUILD_ID.barn12, null)).toBeNull()
    expect(doc.layout.placed).toEqual([
      { id: piece.id, frame: 'celeiro-animais_12', position: clear, map: MAP_ID.farm },
    ])
    expect(doc.barn.size).toBe(8)
    expect(doc.wallet.reis).toBe(0)
    expect(countOf(doc.inventory, 'barra-ouro')).toBe(0)
    settleBuilds(doc, doc.builds[0]!.readyAt)
    expect(doc.barn.size).toBe(12)
    expect(groundOf(farm).isBlockedAt(clear.x, clear.y - 3)).toBe(true)
    expect(doc.coop.size).toBe(0)
  })
  it('checks the site before charging, including an upgrade over an obstacle', () => {
    const farm = farmOn(file)
    const { doc } = farm
    doc.wallet.reis = 140000
    doc.progress.level = 26
    addItem(doc.inventory, 'lenha', 140)
    addItem(doc.inventory, 'pedra', 100)
    addItem(doc.inventory, 'barra-cobre', 5)
    const first = BUILD_ID.coop4
    const next = BUILD_ID.coop8
    expect(confirmBuild(farm, first, null)).toBe(FARM_REFUSAL.notMovable)
    expect(doc.wallet.reis).toBe(140000)
    const blocked = pieceNamed(farm, 'casa-pedra').position
    expect(confirmBuild(farm, first, blocked)).toBe(FARM_REFUSAL.spotTaken)
    expect(doc.wallet.reis).toBe(140000)
    const at = buildCandidate(farm, first, { x: 22.5, y: 33.5 }).piece.position
    expect(confirmBuild({ ...farm, occupants: [at] }, first, at)).toBe(FARM_REFUSAL.spotTaken)
    expect(doc.wallet.reis).toBe(140000)
    expect(buildCandidate({ ...farm, occupants: [{ ...at, area: 'casa-quarto' }] }, first, at).refusal).toBeNull()
    expect(buildCandidate({ ...farm, occupants: [{ x: at.x + 1.6, y: at.y }] }, first, at).refusal).toBe(
      FARM_REFUSAL.spotTaken,
    )
    expect(buildCandidate({ ...farm, occupants: [at] }, BUILD_ID.silo, at).refusal).toBe(FARM_REFUSAL.spotTaken)
    expect(confirmBuild(farm, first, at)).toBeNull()
    const coop = doc.layout.placed[0]!
    expect(doc.wallet.reis).toBe(80000)
    expect(groundOf(farm).isBlockedAt(coop.position.x, coop.position.y)).toBe(true)
    expect(movePiece(farm, { placed: coop.id }, at)).toBe(FARM_REFUSAL.workBusy)
    settleBuilds(doc, doc.builds[0]!.readyAt)
    expect(buildCandidate(farm, next, coop.position).refusal).toBeNull()
    expect(confirmBuild({ ...farm, occupants: [{ x: at.x + 2, y: at.y }] }, next, null)).toBe(FARM_REFUSAL.spotTaken)
    expect(doc.wallet.reis).toBe(80000)
    doc.layout.placed.push({
      ...coop,
      id: doc.layout.nextPlacedId++,
      frame: 'silo',
      position: { x: coop.position.x + 2, y: coop.position.y },
    })
    expect(confirmBuild(farm, next, null)).toBe(FARM_REFUSAL.spotTaken)
    expect(doc.wallet.reis).toBe(80000)
    expect(countOf(doc.inventory, 'barra-cobre')).toBe(5)
    doc.layout.placed.pop()
    expect(confirmBuild(farm, next, blocked)).toBe(FARM_REFUSAL.notMovable)
    expect(confirmBuild(farm, next, null)).toBeNull()
    expect(doc.layout.placed).toEqual([{ ...coop, frame: 'galinheiro_8' }])
    expect(doc.wallet.reis).toBe(0)
    expect(doc.coop.size).toBe(4)
    settleBuilds(doc, doc.builds[0]!.readyAt)
    expect(doc.coop.size).toBe(8)

    doc.progress.level = 31
    doc.wallet.reis = 120000
    addItem(doc.inventory, 'lenha', 100)
    addItem(doc.inventory, 'pedra', 80)
    addItem(doc.inventory, 'barra-prata', 5)
    // The larger coop no longer fits beside the greenhouse. Only a separate move can change its anchor.
    expect(confirmBuild(farm, BUILD_ID.coop12, null)).toBe(FARM_REFUSAL.spotTaken)
    expect(doc.wallet.reis).toBe(120000)
    expect(countOf(doc.inventory, 'barra-prata')).toBe(5)
    const clear = snappedPosition(
      withLayout(farm.wilds.map!, doc.layout).pieces.find((p) => p.id === coop.id)!,
      { x: 31.5, y: 3.5 },
      farm.wilds.map,
    )
    expect(movePiece(farm, { placed: coop.id }, clear)).toBeNull()
    expect(confirmBuild(farm, BUILD_ID.coop12, null)).toBeNull()
    expect(doc.layout.placed).toEqual([{ id: coop.id, position: clear, frame: 'galinheiro_12', map: MAP_ID.farm }])
    expect(doc.coop.size).toBe(8)
    settleBuilds(doc, doc.builds[0]!.readyAt)
    expect(doc.coop.size).toBe(12)
  })

  it('places, moves and stores only owned decoration on the farm (#282)', () => {
    const farm = farmOn(file)
    const { doc } = farm
    const id = 'canteiro-de-margaridas'
    const first = doc.layout.nextPlacedId
    const garden = farm.fieldOrigin!
    expect(parsePlayerCommand({ type: 'colocar', decoration: 'bau', position: OPEN_SPOT })).toBeNull()
    expect(parsePlayerCommand({ type: 'guardar', placed: first - 1 })).toBeNull()
    expect(placeDecoration(farm, id, OPEN_SPOT)).toBe(FARM_REFUSAL.notEnoughItems)
    addItem(doc.inventory, id, 2)
    expect(placeDecoration(farm, id, { x: garden.u + 2, y: garden.v + 2 })).toBe(FARM_REFUSAL.spotTaken)
    expect(placeDecoration(farm, id, OPEN_SPOT)).toBeNull()
    expect(countOf(doc.inventory, id)).toBe(1)
    expect(doc.layout.placed[0]?.id).toBe(first)
    expect(movePiece(farm, { placed: first }, { x: -1, y: 0 })).toBe(FARM_REFUSAL.spotTaken)
    for (const area of [MAP_ID.trail, MAP_ID.village] as const) {
      doc.location.mapId = area
      expect(storeDecoration(farm, first)).toBe(FARM_REFUSAL.notMovable)
      expect(placeDecoration(farm, id, OPEN_SPOT)).toBe(FARM_REFUSAL.notMovable)
      expect(doc.layout.placed).toHaveLength(1)
      expect(countOf(doc.inventory, id)).toBe(1)
    }
    doc.location.mapId = MAP_ID.farm
    expect(storeDecoration(farm, first)).toBeNull()
    expect(storeDecoration(farm, first)).toBe(FARM_REFUSAL.notMovable)
    expect(countOf(doc.inventory, id)).toBe(2)
    expect(doc.layout.placed).toHaveLength(0)
  })
  it('keeps the local vane reachable without granting a room gesture or trapping older layouts', () => {
    const farm = farmOn(file)
    const { doc } = farm
    const at = { x: 6.5, y: 6.5 }
    const frame = 'galo-cata-vento'
    addItem(doc.inventory, frame, 1)
    const gap = { x: at.x, y: at.y + 3 }
    const ring = wallWithGap(gap)
    doc.layout.placed = ring
    doc.layout.nextPlacedId += ring.length
    const well = { map: pieceNamed(farm, FARM_PIECE.well).id }
    expect(checkPlacement(farm, well, gap)).toBeNull()
    expect(placeDecoration(farm, frame, at)).toBeNull()
    const vane = doc.layout.placed.at(-1)!
    expect(canTouchDecoration(doc.layout, vane.id, vane.position, 0)).toBe(false)
    expect(checkPlacement(farm, well, gap)).toBe(FARM_REFUSAL.cutsPath)
    doc.layout.moved[well.map] = gap
    const chest = { map: pieceNamed(farm, FARM_PIECE.chest).id }
    expect(checkPlacement(farm, chest, OPEN_SPOT)).toBeNull()
    expect(storeDecoration(farm, vane.id)).toBeNull()
    expect(placeDecoration(farm, frame, at)).toBe(FARM_REFUSAL.cutsPath)
  })

  it('keeps a decoration placed when the last slot has been used', () => {
    const farm = farmOn(file)
    const id = 'canteiro-de-margaridas'
    addItem(farm.doc.inventory, id, 1)
    expect(placeDecoration(farm, id, OPEN_SPOT)).toBeNull()
    addItem(farm.doc.inventory, 'lenha', INVENTORY.bagSlots * INVENTORY.stackMax)
    expect(storeDecoration(farm, PLACED_PIECE_FIRST_ID)).toBe(FARM_REFUSAL.bagFull)
    expect(farm.doc.layout.placed).toHaveLength(1)
    expect(countOf(farm.doc.inventory, id)).toBe(0)
  })
  it('only ties ribbons to a free gate post', () => {
    const farm = farmOn(file)
    const id = 'fitas-do-bonfim'
    addItem(farm.doc.inventory, id, 2)
    const post = pieceNamed(farm, FARM_PIECE.gate)
    expect(placeDecoration(farm, id, OPEN_SPOT)).toBe(FARM_REFUSAL.onlyOnGate)
    // It starts on the nearest gate piece, then on the other, until none is free.
    expect(freeGateSpot(farm, id, { x: 0, y: 35 })).toEqual(post.position)
    expect(placeDecoration(farm, id, post.position)).toBeNull()
    expect(placeDecoration(farm, id, post.position)).toBe(FARM_REFUSAL.spotTaken)
    const other = freeGateSpot(farm, id, { x: 0, y: 35 })!
    expect(other).not.toEqual(post.position)
    expect(placeDecoration(farm, id, other)).toBeNull()
    expect(freeGateSpot(farm, id, post.position)).toBeUndefined()
    expect(movePiece(farm, { placed: farm.doc.layout.placed[0]!.id }, OPEN_SPOT)).toBe(FARM_REFUSAL.onlyOnGate)
  })
  it('gives the gate one ovenbird nest, on the free middle post, at a dawn after rain', () => {
    const farm = farmOn(file)
    const { layout } = farm.doc
    const middle = Math.max(...gatePieces(farm.wilds.map!).map(({ position }) => position.x))
    const lucky = { ...farm, random: () => 0 }
    expect(buildNest(lucky, 0)).toBeUndefined()
    expect(buildNest({ ...farm, random: () => 1 / NEST.oneIn }, 30)).toBeUndefined()

    addItem(farm.doc.inventory, 'fitas-do-bonfim', 1)
    const post = gatePieces(farm.wilds.map!).find(({ position }) => position.x === middle)!
    expect(placeDecoration(farm, 'fitas-do-bonfim', post.position)).toBeNull()
    expect(buildNest(lucky, 1)).toBeUndefined()

    expect(storeDecoration(farm, layout.placed[0]!.id)).toBeNull()
    const id = buildNest(lucky, 1)!
    expect(layout.placed).toEqual([{ id, frame: RARE_ID.nest, map: MAP_ID.farm, position: post.position }])
    // Put away or not, it is the only one ever.
    expect(storeDecoration(farm, id)).toBeNull()
    expect(countOf(farm.doc.inventory, RARE_ID.nest)).toBe(1)
    expect(buildNest(lucky, 1)).toBeUndefined()
  })
  it('moves the well: its new foot is kept, the ground blocks there and frees its old spot', () => {
    const farm = farmOn(file)
    const well = pieceNamed(farm, FARM_PIECE.well)
    const before = groundOf(farm)
    expect(before.isBlockedAt(well.position.x, well.position.y)).toBe(true)
    expect(movePiece(farm, { map: well.id }, OPEN_SPOT)).toBeNull()
    const at = farm.doc.layout.moved[well.id]!
    expect(Math.hypot(at.x - OPEN_SPOT.x, at.y - OPEN_SPOT.y)).toBeLessThan(PLACE_STEP_TILES)
    const after = groundOf(farm)
    expect(after.isBlockedAt(OPEN_SPOT.x, OPEN_SPOT.y)).toBe(true)
    expect(after.isBlockedAt(well.position.x, well.position.y)).toBe(false)
    // Back on its own spot: the layout forgets it.
    expect(movePiece(farm, { map: well.id }, well.position)).toBeNull()
    expect(isLayoutEmpty(farm.doc.layout)).toBe(true)
  })

  it('moves the doghouse only once it is mended, and keeps a free cell for its dog', () => {
    const farm = farmOn(file)
    const { doc } = farm
    const doghouse = pieceNamed(farm, 'casinha-cachorro_quebrada')
    const ref = { map: doghouse.id }
    const well = { map: pieceNamed(farm, FARM_PIECE.well).id }
    expect(movePiece(farm, ref, OPEN_SPOT)).toBe(FARM_REFUSAL.notMovable)
    const { u, v } = farm.fieldOrigin!
    const gardens = () => GARDEN_STEPS.map((size) => checkGardenPlacement(farm, { x: u, y: v }, size))
    const before = gardens()
    doc.repairs.casinha = 1
    // The dog where every farm has him today never stops a garden from growing.
    expect(gardens()).toEqual(before)
    expect(movePiece(farm, ref, OPEN_SPOT)).toBeNull()
    const at = doc.layout.moved[doghouse.id]!
    expect(groundOf(farm).isBlockedAt(at.x, at.y)).toBe(true)
    expect(groundOf(farm).isBlockedAt(doghouse.position.x, doghouse.position.y)).toBe(false)
    const dog = guardDogBy(doc, { ...doghouse, position: at })!.position
    expect(checkPlacement(farm, well, dog)).toBe(FARM_REFUSAL.spotTaken)
    // Nor may the house stand where something already takes the dog's cell.
    doc.layout.moved = {}
    addItem(doc.inventory, 'canteiro-de-margaridas', 1)
    expect(placeDecoration(farm, 'canteiro-de-margaridas', dog)).toBeNull()
    expect(movePiece(farm, ref, OPEN_SPOT)).toBe(FARM_REFUSAL.spotTaken)
  })

  it('moves the weather station only once built, never during an upgrade, with room for its instruments', () => {
    const farm = farmOn(file)
    const { doc } = farm
    const station = pieceNamed(farm, 'estacao')
    const ref = { map: station.id }
    const { u, v } = farm.fieldOrigin!
    const gardens = () => GARDEN_STEPS.map((size) => checkGardenPlacement(farm, { x: u, y: v }, size))
    const before = gardens()
    expect(movePiece(farm, ref, OPEN_SPOT)).toBe(FARM_REFUSAL.notMovable)
    doc.repairs.estacao = 1
    const job = {
      id: 1,
      what: { repair: 'estacao', level: 2 },
      place: null,
      startedAt: 0,
      readyAt: 1,
      helpers: [],
    } as const
    doc.builds = [{ ...job, helpers: [] }]
    expect(movePiece(farm, ref, OPEN_SPOT)).toBe(FARM_REFUSAL.workBusy)
    doc.builds = []
    expect(movePiece(farm, ref, OPEN_SPOT)).toBeNull()
    const at = doc.layout.moved[station.id]!
    expect(groundOf(farm).isBlockedAt(at.x, at.y)).toBe(true)
    expect(groundOf(farm).isBlockedAt(station.position.x, station.position.y)).toBe(false)
    // A bed right beside the box fits at level 1. The last level's rain gauge would stand on it.
    addItem(doc.inventory, 'vaso-de-flor', 1)
    expect(placeDecoration(farm, 'vaso-de-flor', { x: at.x + 1, y: at.y })).toBeNull()
    doc.layout.moved = {}
    doc.repairs.estacao = 3
    expect(movePiece(farm, ref, OPEN_SPOT)).toBe(FARM_REFUSAL.spotTaken)
    doc.layout.placed = []
    expect(movePiece(farm, ref, OPEN_SPOT)).toBeNull()
    const moved = doc.layout.moved[station.id]!
    addItem(doc.inventory, 'vaso-de-flor', 1)
    expect(placeDecoration(farm, 'vaso-de-flor', { x: moved.x + 1, y: moved.y })).toBe(FARM_REFUSAL.spotTaken)
    // Where every farm has it, it goes back to exactly, and it never stops a garden from growing.
    expect(movePiece(farm, ref, station.position)).toBeNull()
    expect(isLayoutEmpty(doc.layout)).toBe(true)
    expect(gardens()).toEqual(before)
  })

  it('keeps one stocked Baú and moves its collision and reach with the saved layout (#527)', () => {
    const farm = farmOn(file)
    const chest = pieceNamed(farm, FARM_PIECE.chest)
    const ref = { map: chest.id }
    const corn = { itemId: 'milho', quality: 2, qty: 5 } as const
    farm.doc.inventory = [{ ...corn }]
    expect(storeInChest(farm.doc, 0)).toBeNull()
    expect(movePiece(farm, ref, pieceNamed(farm, FARM_PIECE.house).position)).toBe(FARM_REFUSAL.spotTaken)
    expect(isLayoutEmpty(farm.doc.layout)).toBe(true)
    expect(farm.doc.chest).toEqual([corn])
    expect(movePiece(farm, ref, OPEN_SPOT)).toBeNull()

    const restored = farmOn(file)
    restored.doc = structuredClone(farm.doc)
    const map = withLayout(restored.wilds.map!, restored.doc.layout, groundOf(restored))
    const at = restored.doc.layout.moved[chest.id]!
    expect(map.pieces.filter((p) => p.piece === FARM_PIECE.chest)).toMatchObject([{ id: chest.id, position: at }])
    expect(map.collision.isBlockedAt(chest.position.x, chest.position.y)).toBe(false)
    expect(map.collision.isBlockedAt(at.x, at.y)).toBe(true)
    expect(checkPlace(map, chest.position, { type: FARM_COMMAND.guardarIguais })).toBe(PLACE_REFUSAL.tooFar)
    expect(checkPlace(map, { x: at.x, y: at.y + 1 }, { type: FARM_COMMAND.guardarIguais })).toBeNull()
    expect(movePiece(restored, ref, chest.position)).toBeNull()
    expect(isLayoutEmpty(restored.doc.layout)).toBe(true)
    expect(restored.doc.chest).toEqual([corn])
    expect(takeOutOfChest(restored.doc, 0)).toBeNull()
    expect(restored.doc.chest).toEqual([])
    expect(restored.doc.inventory).toEqual([corn])
  })

  it('fits the chest beside the steps of the house wherever the house stands, never in it (#527)', () => {
    const farm = farmOn(file)
    const chest = pieceNamed(farm, FARM_PIECE.chest)
    const house = pieceNamed(farm, FARM_PIECE.house)
    const ref = { map: chest.id }
    const clearing = { x: 34, y: 27 }
    const shift = (at: Vec2) => ({
      x: at.x + clearing.x - house.position.x,
      y: at.y + clearing.y - house.position.y,
    })
    expect(checkPlacement(farm, ref, chest.position)).toBeNull()
    farm.doc.layout.moved[house.id] = shift(house.position)
    expect(checkPlacement(farm, ref, shift(chest.position))).toBeNull()
    farm.doc.layout.moved[house.id] = { x: house.position.x, y: house.position.y + 1 }
    expect(checkPlacement(farm, ref, chest.position)).toBe(FARM_REFUSAL.spotTaken)
    expect(movePiece(farm, { map: house.id }, house.position)).toBeNull()
  })

  it('lets every movable map piece return exactly to its original position (#527)', () => {
    const farm = farmOn(file)
    farm.doc.repairs.casinha = 1
    farm.doc.repairs.estacao = 1
    const pieces = farm.wilds.map!.pieces.filter(isMovablePiece)
    expect(pieces).toHaveLength(10)
    for (const piece of pieces) {
      const ref = { map: piece.id }
      // This clearing fits even the farmhouse on both maps.
      expect(movePiece(farm, ref, { x: 34, y: 27 }), piece.piece).toBeNull()
      expect(farm.doc.layout.moved[piece.id]).toBeDefined()
      expect(movePiece(farm, ref, piece.position), piece.piece).toBeNull()
      expect(isLayoutEmpty(farm.doc.layout), piece.piece).toBe(true)
    }
  })

  it('refuses ocupado on another piece, a wild thing, the garden or off the map', () => {
    const farm = farmOn(file)
    const well = pieceNamed(farm, FARM_PIECE.well)
    const house = pieceNamed(farm, 'casa-pedra')
    const rock = pieceNamed(farm, 'rocha_grande')
    const ref = { map: well.id }
    expect(checkPlacement(farm, ref, house.position)).toBe(FARM_REFUSAL.spotTaken)
    expect(checkPlacement(farm, ref, rock.position)).toBe(FARM_REFUSAL.spotTaken)
    const origin = farm.fieldOrigin!
    expect(checkPlacement(farm, ref, { x: origin.u + 2, y: origin.v + 2.5 })).toBe(FARM_REFUSAL.spotTaken)
    expect(checkPlacement(farm, ref, { x: -3, y: 9.5 })).toBe(FARM_REFUSAL.spotTaken)
  })

  it('refuses portao within 2 tiles of the gate', () => {
    const farm = farmOn(file)
    const well = pieceNamed(farm, FARM_PIECE.well)
    const gate = farm.wilds.map!.spawns.get('da-vila')!
    expect(checkPlacement(farm, { map: well.id }, { x: gate.x - 3, y: gate.y + 0.5 })).toBe(FARM_REFUSAL.nearGate)
  })

  it('refuses caminho for a spot that walls the house door off from the gate', () => {
    const farm = farmOn(file)
    const house = pieceNamed(farm, 'casa-pedra')
    const well = pieceNamed(farm, FARM_PIECE.well)
    // Without the wall, the spot is fine.
    expect(checkPlacement(farm, { map: well.id }, gapFoot(house))).toBeNull()
    const ring = wallWithGap(gapFoot(house))
    farm.doc.layout.placed = ring
    farm.doc.layout.nextPlacedId = PLACED_PIECE_FIRST_ID + ring.length
    const gap = gapFoot(house)
    expect(checkPlacement(farm, { map: well.id }, gap)).toBe(FARM_REFUSAL.cutsPath)
    // With the gap open the door is reached: the well fits elsewhere.
    expect(checkPlacement(farm, { map: well.id }, OPEN_SPOT)).toBeNull()
  })

  it('refuses frente for what leaves nowhere to stand before the mailbox, moved or placed (USE_SIDES)', () => {
    const farm = farmOn(file)
    const mailbox = pieceNamed(farm, FARM_PIECE.mailbox)
    const well = { map: pieceNamed(farm, FARM_PIECE.well).id }
    const before: Vec2 = { x: mailbox.position.x + 1.4, y: mailbox.position.y + 0.3 }
    expect(checkPlacement(farm, well, before)).toBe(FARM_REFUSAL.blocksFront)
    addItem(farm.doc.inventory, 'moedor', 1)
    expect(placeDecoration(farm, 'moedor', { x: mailbox.position.x + 0.9, y: before.y })).toBe(FARM_REFUSAL.blocksFront)
    // Nor may the mailbox go where the well shuts its door; on the well's other side its door is free.
    expect(movePiece(farm, well, OPEN_SPOT)).toBeNull()
    expect(checkPlacement(farm, { map: mailbox.id }, { x: 21.85, y: 32.2 })).toBe(FARM_REFUSAL.blocksFront)
    expect(checkPlacement(farm, { map: mailbox.id }, { x: 24.1, y: 32.2 })).toBeNull()
    // A farm that has it shut from before the rule may still move everything else.
    farm.doc.layout.moved[well.map] = before
    const chest = { map: pieceNamed(farm, FARM_PIECE.chest).id }
    expect(checkPlacement(farm, chest, OPEN_SPOT)).toBeNull()
  })

  it('retires the village sign without reassigning its saved object id', () => {
    const pieces = farmOn(file).wilds.map!.pieces
    expect(pieces.some((piece) => piece.piece === 'placa-vila' || piece.id === 10)).toBe(false)
  })

  it('never moves the gate or a wild thing', () => {
    const farm = farmOn(file)
    for (const frame of ['porteira', 'rocha_pequena']) {
      expect(movePiece(farm, { map: pieceNamed(farm, frame).id }, OPEN_SPOT)).toBe(FARM_REFUSAL.notMovable)
    }
  })

  it('lets wild things grow where a moved piece stood and never where it stands now', () => {
    const farm = farmOn(file)
    const well = pieceNamed(farm, FARM_PIECE.well)
    expect(movePiece(farm, { map: well.id }, OPEN_SPOT)).toBeNull()
    const growth = growthGroundFor(farm.doc, farm.wilds)!
    expect(growth.isTaken(Math.floor(OPEN_SPOT.x), Math.floor(OPEN_SPOT.y))).toBe(true)
    expect(growth.isTaken(Math.floor(well.position.x), Math.floor(well.position.y))).toBe(false)
  })
})

/** Where the gap in the wall lies: 3 tiles in front of the house door (the well's foot keeps its half tile on v). */
function gapFoot(house: MapPiece): Vec2 {
  return { x: house.position.x, y: house.position.y + 6.5 }
}

/**
 * Wells placed side by side in a square, one tile apart (their footprints overlap into a
 * wall), with three left out in front where the well being moved will stand.
 */
function wallWithGap(gap: Vec2): PlacedPiece[] {
  const centre = { x: gap.x, y: gap.y - 3 }
  const ring: PlacedPiece[] = []
  const add = (x: number, y: number) => {
    if (Math.abs(y - gap.y) < 0.01 && Math.abs(x - gap.x) <= 1) return
    ring.push({ id: PLACED_PIECE_FIRST_ID + ring.length, frame: FARM_PIECE.well, map: MAP_ID.farm, position: { x, y } })
  }
  for (let d = -3; d <= 3; d++) {
    add(centre.x + d, centre.y - 3)
    add(centre.x + d, centre.y + 3)
    add(centre.x - 3, centre.y + d)
    add(centre.x + 3, centre.y + d)
  }
  return ring
}

describe.each(FARM_MAP_FILES)('moving the fenced garden on %s', (file) => {
  const VASE = 'vaso-de-flor'
  const garden = { garden: true } as const
  const near = { x: 17, y: 18 }
  const cleared = { x: 23, y: 18 }
  function clearPlot(farm: ReturnType<typeof farmOn>) {
    for (const spot of farm.wilds.all()) farm.doc.wilds[spot.id] = { stage: null, hits: 0, regrowAt: null, at: null }
  }

  it('moves the bica with every repair level and keeps the anchor on expansion, visits and reload', () => {
    for (const level of [0, 1, 2, 3]) {
      const farm = farmOn(file)
      const { doc, wilds } = farm
      doc.repairs.bica = level
      const bica = pieceNamed(farm, 'bica_quebrada')
      expect(movePiece(farm, garden, near)).toBeNull()
      const position = { x: 17, y: 16.4 }
      expect(doc.layout.moved[bica.id]).toEqual(position)
      const visit = withLayout(wilds.map!, structuredClone(doc.layout))
      expect(visit.pieces.find((p) => p.id === bica.id)?.position).toEqual(position)
      expect(bica.position).toEqual({ x: 18, y: 15.4 })
      expect(doc.repairs.bica).toBe(level)
      const run = waterBica(farm, NOON)
      expect(run?.rows.length ?? 0).toBe(Math.min(4, level * 2))
      if (level) expect(run?.rows[0]?.[0]).toEqual({ u: 17, v: 18 })
      doc.location = { mapId: 'farm', x: 19.5, y: 19.5 }
      delete doc.layout.moved[bica.id]
      attachGardenBica(farm)
      expect(doc.layout.moved[bica.id]).toEqual(position)
      expect(movePiece(farm, garden, { x: 18, y: 17 })).toBeNull()
      expect(isLayoutEmpty(doc.layout)).toBe(true)
    }
  })

  it.each([
    [0, 9, 1],
    [1, 6, 1],
    [2, 8, 2],
    [3, 10, 3],
  ])('checks the actual pipe end at tier %i against players and objects', (level, count, extension) => {
    const farm = farmOn(file)
    clearPlot(farm)
    const { doc } = farm
    doc.repairs.bica = level
    const target = gardenBica(farm.wilds.map!, farm.fieldOrigin!, { u: 22, v: 17 }, level)!
    const end = { x: cleared.x + extension + 0.25, y: 16.5 }
    expect(cellsOfPiece(target)).toHaveLength(count)
    expect(cellsOfPiece(target)).toContainEqual({ u: Math.floor(end.x), v: 16 })
    expect(checkGardenPlacement(farm, cleared)).toBeNull()
    expect(movePiece({ ...farm, occupants: [end] }, garden, cleared)).toBe(FARM_REFUSAL.spotTaken)
    // A step past its end one may stand.
    expect(checkGardenPlacement({ ...farm, occupants: [{ ...end, x: end.x + 1 }] }, cleared)).toBeNull()
    expect(checkGardenPlacement({ ...farm, occupants: [{ ...end, area: 'casa-quarto' }] }, cleared)).toBeNull()
    doc.layout.placed.push({ id: PLACED_PIECE_FIRST_ID, frame: 'bau', map: 'farm', position: end })
    expect(movePiece(farm, garden, cleared)).toBe(FARM_REFUSAL.spotTaken)
    expect(doc.layout.moved).toEqual({})
    doc.layout.placed = []
    expect(movePiece(farm, garden, cleared)).toBeNull()
    expect(groundOf(farm).isBlockedAt(end.x, end.y)).toBe(true)
    expect(checkPlacement(farm, { map: pieceNamed(farm, 'bau').id }, end)).toBe(FARM_REFUSAL.spotTaken)
  })

  it.each([2, 3])('reserves the extension before the bica reaches level %i', (level) => {
    const farm = farmOn(file)
    const { doc } = farm
    doc.repairs.bica = level - 1
    expect(canExtendBica(farm, level)).toBe(true)
    clearPlot(farm)
    expect(movePiece(farm, garden, cleared)).toBeNull()
    const tip = { x: cleared.x + level + 0.5, y: 16.5 }
    doc.layout.placed.push({ id: PLACED_PIECE_FIRST_ID, frame: 'bau', map: 'farm', position: tip })
    expect(canExtendBica(farm, level)).toBe(false)
    doc.layout.placed = []
    expect(canExtendBica(farm, level)).toBe(true)
    doc.builds.push({
      id: 1,
      what: { repair: 'bica', level },
      place: null,
      startedAt: NOON,
      readyAt: NOON + HOUR_MS,
      helpers: [],
    })
    expect(checkPlacement(farm, { map: pieceNamed(farm, 'bau').id }, tip)).toBe(FARM_REFUSAL.spotTaken)
  })

  it('refuses a bica off the edge, on a blocker or under construction without touching the farm', () => {
    const farm = farmOn(file)
    expect(movePiece(farm, garden, { x: 30, y: 1 })).toBe(FARM_REFUSAL.spotTaken)
    clearPlot(farm)
    expect(checkGardenPlacement(farm, cleared)).toBeNull()
    expect(checkGardenPlacement({ ...farm, occupants: [{ x: 23, y: 16.4 }] }, cleared)).toBe(FARM_REFUSAL.spotTaken)
    farm.doc.layout.placed.push({
      id: PLACED_PIECE_FIRST_ID,
      frame: 'bau',
      map: 'farm',
      position: { x: 23.5, y: 15.5 },
    })
    expect(movePiece(farm, garden, cleared)).toBe(FARM_REFUSAL.spotTaken)
    farm.doc.layout.placed = []
    farm.doc.builds.push({
      id: 1,
      what: { repair: 'bica', level: 1 },
      place: null,
      startedAt: NOON,
      readyAt: NOON + HOUR_MS,
      helpers: [],
    })
    expect(movePiece(farm, garden, cleared)).toBe(FARM_REFUSAL.workBusy)
    expect(isLayoutEmpty(farm.doc.layout)).toBe(true)
  })
  it('carries the half-grown crop, its care and the map soil through an overlapping shift and a reload', () => {
    const farm = farmOn(file)
    const sheet = cropById('alface')!
    addItem(farm.doc.inventory, sheet.seedId, 1)
    expect(plantSeed(farm, 19, 18, sheet.seedId)).toBeNull()
    expect(waterPlot(farm, 19, 18)).toBeNull()
    const wetUntil = farm.doc.tiles['19,18']!.wetUntil
    const control = structuredClone(farm.doc)
    const half = NOON + sheet.growMs / 2
    const command = { type: FARM_COMMAND.mover, piece: garden, position: { x: 17.2, y: 18.3 } }
    expect(parsePlayerCommand(command)).toEqual(command)
    expect(parsePlayerCommand({ ...command, piece: { garden: true, map: 2 } })).toBeNull()
    expect(movePiece({ ...farm, now: half }, garden, command.position)).toBeNull()
    const tile = farm.doc.tiles['18,19']
    expect(tile).toMatchObject({
      wetUntil,
      crop: { checkedAt: half, grownMs: sheet.growMs / 2, wetMs: sheet.growMs / 2, dryMs: 0 },
    })
    expect(farm.doc.tiles['19,18']?.crop).toBeNull()
    expect(Object.keys(farm.doc.tiles)).toHaveLength(16)
    const origin = gardenOrigin(farm.doc.layout, farm.fieldOrigin!)
    expect(origin).toEqual({ u: 16, v: 17 })
    expect(Object.keys(farm.doc.layout.moved)).toHaveLength(gardenFencePieces(origin).length + 1)
    const reloaded = new PredictedFarm(farm.doc, worlds.byFile(file).newGround(), half, farm.wilds, farm.fieldOrigin)
    expect(reloaded.state.doc.tiles['18,19']).toEqual(tile)
    for (const ground of [farm.ground, reloaded.state.ground]) {
      expect(ground.terrainOf(21, 17)).not.toBe(GROUND_TERRAIN.tilled)
      expect(ground.terrainOf(17, 21)).toBe(GROUND_TERRAIN.tilled)
      expect(ground.waterAt(18, 19)).toEqual(farm.ground.waterAt(18, 19))
    }
    const ripe = { ...farm, now: NOON + sheet.growMs, random: () => 0.04 }
    const expected = harvestPlot({ ...ripe, doc: control }, 19, 18)
    expect(expected).toMatchObject({ quality: 2 })
    expect(harvestPlot(ripe, 18, 19)).toEqual(expected)
  })
  it('keeps an older garden near the map edge intact until safely repositioned', () => {
    const farm = farmOn(file)
    const { layout } = farm.doc
    recordFence(layout, farm.fieldOrigin!, { u: 29, v: 0 }, GARDEN_START)
    const saved = structuredClone(layout)
    attachGardenBica(farm)
    expect(layout).toEqual(saved)
    clearPlot(farm)
    expect(movePiece(farm, garden, cleared)).toBeNull()
    expect(layout.moved[pieceNamed(farm, 'bica_quebrada').id]).toEqual({ x: 23, y: 16.4 })
  })

  it('settles dry time exactly once and returns the whole patch home', () => {
    const farm = farmOn(file)
    const sheet = cropById('alface')!
    addItem(farm.doc.inventory, sheet.seedId, 1)
    expect(plantSeed(farm, 19, 18, sheet.seedId)).toBeNull()
    const now = NOON + 5000
    expect(movePiece({ ...farm, now }, garden, near)).toBeNull()
    expect(farm.doc.tiles['18,19']!.crop).toMatchObject({ checkedAt: now, dryMs: 5000 })
    expect(movePiece({ ...farm, now }, garden, { x: 18, y: 17 })).toBeNull()
    expect(farm.doc.tiles['19,18']!.crop).toMatchObject({ checkedAt: now, dryMs: 5000 })
    expect(isLayoutEmpty(farm.doc.layout)).toBe(true)
  })
  it('can still pay all the original garden steps beside the bica', () => {
    const farm = farmOn(file)
    farm.doc.progress.level = 35
    farm.doc.wallet.reis = 500000
    for (const step of GARDEN_STEPS) expect(buyGardenStep(farm)).toEqual(step)
  })
  it('takes a vase against its boards, never in its gate, and says it is in the way once the garden grows', () => {
    const farm = farmOn(file)
    farm.doc.progress.level = 35
    farm.doc.wallet.reis = 500000
    clearPlot(farm)
    addItem(farm.doc.inventory, VASE, 1)
    const { u1, v1 } = fenceLines(farm.fieldOrigin!, GARDEN_START)
    const gate = gardenGate(farm.fieldOrigin!, GARDEN_START)
    const before = (x: number) => (away: number) => !placeDecoration(farm, VASE, { x, y: v1 + away })
    const steps = Array.from({ length: 8 }, (_, i) => i * PLACE_STEP_TILES)
    expect(steps.slice(0, 1 / PLACE_STEP_TILES).some(before(gate.x))).toBe(false)
    expect(steps.some(before(u1 - 0.5))).toBe(true)
    const placed = farm.doc.layout.placed[0]!
    const vase = pieceOf(farm.wilds.map!, farm.doc.layout, { placed: placed.id })!
    // The boards take their quarter of a square, the vase the next one.
    expect(Math.min(...vase.footprint.map(({ y }) => y)) - v1).toBeLessThan(2 * PLACE_STEP_TILES)

    let step = buyGardenStep(farm)
    while (typeof step !== 'string') step = buyGardenStep(farm)
    expect(step).toBe(FARM_REFUSAL.fenceBlocked)
    expect(inNextStepsWay(farm)).toEqual({ pieces: [placed.id], fence: [] })
    expect(storeDecoration(farm, placed.id)).toBeNull()
    expect(inNextStepsWay(farm)).toEqual({ pieces: [], fence: [] })
    expect(typeof buyGardenStep(farm)).toBe('object')
  })
  it('fits a step at the new site or refuses without charging', () => {
    const farm = farmOn(file)
    farm.doc.progress.level = 35
    farm.doc.wallet.reis = 99999
    expect(movePiece(farm, garden, near)).toBeNull()
    expect(buyGardenStep(farm)).toBe(FARM_REFUSAL.fenceBlocked)
    expect(farm.doc.wallet.reis).toBe(99999)
    clearPlot(farm)
    expect(movePiece(farm, garden, cleared)).toBeNull()
    expect(farm.ground.terrainOf(18, 18)).toBe(GROUND_TERRAIN.grass)
    expect(buyGardenStep(farm)).toEqual(GARDEN_STEPS[0])
    expect(farm.doc.wallet.reis).toBe(99999 - GARDEN_STEPS[0]!.price)
    expect(farm.doc.layout.moved[pieceNamed(farm, 'bica_quebrada').id]).toEqual({ x: 23, y: 16.4 })
    expect(Object.keys(farm.doc.layout.moved)).toHaveLength(
      gardenFencePieces({ u: 22, v: 17 }, farm.doc.garden).length + 1,
    )
  })
  it.each([GROUND_TERRAIN.water, GROUND_TERRAIN.path])('keeps two cells of grass before %s', (terrain) => {
    const farm = farmOn(file)
    clearPlot(farm)
    const at = cleared
    expect(checkGardenPlacement(farm, at)).toBeNull()
    expect(farm.ground.setCell(29, 19, terrain)).toBe(true)
    expect(checkGardenPlacement(farm, at)).toBeNull()
    expect(farm.ground.setCell(28, 19, terrain)).toBe(true)
    const before = structuredClone(farm.doc)
    expect(movePiece(farm, garden, at)).toBe(FARM_REFUSAL.spotTaken)
    expect(farm.doc).toEqual(before)
  })
})
