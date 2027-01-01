import {
  addItem,
  buyGardenStep,
  cellsOfPiece,
  checkFence,
  countOf,
  FARM_MAP_FILES,
  FARM_REFUSAL,
  FENCE_BATCH_MAX,
  FENCE_ITEM,
  fenceLineOf,
  fenceLines,
  fenceSite,
  findPath,
  GARDEN_START,
  growthGroundFor,
  inNextStepsWay,
  INTERIOR_MAP,
  INVENTORY,
  layFence,
  parseFarmLayout,
  parsePlayerCommand,
  placeDecoration,
  storeDecoration,
  storeFence,
  type FenceRun,
  type Vec2,
} from '@ff2/shared'
import { beforeAll, describe, expect, it } from 'vitest'
import { loadFarmWorlds, type FarmWorlds } from './farmWorld'
import { groundOf, newLayoutFarm, pieceNamed } from './farmLayoutFixture'

let worlds: FarmWorlds
beforeAll(async () => {
  worlds = await loadFarmWorlds()
})

const along = (dir: 'u' | 'v', u: number, v: number, count: number): FenceRun[] =>
  Array.from({ length: count }, (_, k) => (dir === 'u' ? { u: u + k, v, dir } : { u, v: v + k, dir }))

/** The corner of three by three free grass cells, on every farm map. */
const YARD = { u: 10, v: 21 }
const INSIDE: Vec2 = { x: YARD.u + 1.6, y: YARD.v + 1.6 }
const OUTSIDE: Vec2 = { x: YARD.u + 1.6, y: YARD.v + 4.6 }
const ring = (): FenceRun[] => [
  ...along('u', YARD.u, YARD.v, 3),
  ...along('u', YARD.u, YARD.v + 3, 3),
  ...along('v', YARD.u, YARD.v, 3),
  ...along('v', YARD.u + 3, YARD.v, 3),
]
const GATE_EDGE: FenceRun = { u: YARD.u + 1, v: YARD.v + 3, dir: 'u' }

describe.each(FARM_MAP_FILES)('the decoration fence on %s', (file) => {
  const farmWith = (runs = 40, gates = 2) => {
    const farm = newLayoutFarm(worlds, file)
    addItem(farm.doc.inventory, FENCE_ITEM.run, runs)
    addItem(farm.doc.inventory, FENCE_ITEM.gate, gates)
    return farm
  }

  it('lays a whole line at once, stops walkers there and gives every run back', () => {
    const farm = farmWith(5)
    const line = along('u', YARD.u, YARD.v, 3)
    expect(layFence(farm, FENCE_ITEM.run, line)).toBeNull()
    expect(countOf(farm.doc.inventory, FENCE_ITEM.run)).toBe(2)
    expect(farm.doc.layout.fence).toEqual(line)
    expect(groundOf(farm).isBlockedAt(YARD.u + 1.5, YARD.v)).toBe(true)
    expect(groundOf(farm).isBlockedAt(YARD.u + 1.5, YARD.v + 0.5)).toBe(false)
    expect(parseFarmLayout(JSON.stringify(farm.doc.layout)).fence).toEqual(line)

    expect(layFence(farm, FENCE_ITEM.run, along('v', YARD.u, YARD.v, 3))).toBe(FARM_REFUSAL.notEnoughItems)
    expect(layFence(farm, FENCE_ITEM.run, [line[0]!])).toBe(FARM_REFUSAL.spotTaken)
    expect(countOf(farm.doc.inventory, FENCE_ITEM.run)).toBe(2)

    expect(storeFence(farm, [line[1]!])).toBeNull()
    expect(farm.doc.layout.fence).toEqual([line[0], line[2]])
    expect(storeFence(farm, line)).toBe(FARM_REFUSAL.notMovable)
    expect(storeFence(farm, [line[0]!, line[2]!])).toBeNull()
    expect(countOf(farm.doc.inventory, FENCE_ITEM.run)).toBe(5)
    expect('fence' in farm.doc.layout).toBe(false)
  })

  it('never shuts ground off: the last side of a yard needs a gate, which stops nobody', () => {
    const farm = farmWith()
    expect(layFence(farm, FENCE_ITEM.run, ring())).toBe(FARM_REFUSAL.closesTheWay)
    expect(farm.doc.layout.fence).toBeUndefined()
    const open = ring().filter((run) => !(run.dir === 'u' && run.u === GATE_EDGE.u && run.v === GATE_EDGE.v))
    expect(layFence(farm, FENCE_ITEM.run, open)).toBeNull()
    expect(layFence(farm, FENCE_ITEM.run, [GATE_EDGE])).toBe(FARM_REFUSAL.closesTheWay)
    expect(layFence(farm, FENCE_ITEM.gate, [GATE_EDGE])).toBeNull()
    const path = findPath(groundOf(farm), OUTSIDE, INSIDE)
    expect(path?.at(-1)).toMatchObject(INSIDE)
    expect(layFence(farm, FENCE_ITEM.run, [GATE_EDGE])).toBe(FARM_REFUSAL.spotTaken)
  })

  it('never lays a gate over a run: it goes in the opening the run leaves', () => {
    const farm = farmWith(3, 1)
    const line = along('u', YARD.u, YARD.v + 3, 3)
    expect(layFence(farm, FENCE_ITEM.run, line)).toBeNull()
    expect(layFence(farm, FENCE_ITEM.gate, [GATE_EDGE])).toBe(FARM_REFUSAL.spotTaken)
    expect(countOf(farm.doc.inventory, FENCE_ITEM.gate)).toBe(1)
    expect(storeFence(farm, [GATE_EDGE])).toBeNull()
    expect(layFence(farm, FENCE_ITEM.gate, [GATE_EDGE])).toBeNull()
    expect(countOf(farm.doc.inventory, FENCE_ITEM.run)).toBe(1)
    expect(farm.doc.layout.fence).toHaveLength(3)
    expect(storeFence(farm, line)).toBeNull()
    expect(countOf(farm.doc.inventory, FENCE_ITEM.run)).toBe(3)
    expect(countOf(farm.doc.inventory, FENCE_ITEM.gate)).toBe(1)
  })

  it('goes round things, never through one, and nothing is put down over a run', () => {
    const farm = farmWith()
    const map = farm.wilds.map!
    const house = cellsOfPiece(pieceNamed(farm, 'casa-pedra'))
    const inner = house.find(({ u, v }) => house.some((cell) => cell.u === u && cell.v === v - 1))!
    const { u0, v0, u1 } = fenceLines(farm.fieldOrigin!, GARDEN_START)
    const refused: FenceRun[] = [
      { ...inner, dir: 'u' },
      { u: u0, v: v0, dir: 'u' },
      { u: u0 + 1, v: v0 + 1, dir: 'v' },
      { u: 0, v: 5, dir: 'v' },
      { u: 5, v: map.heightTiles, dir: 'u' },
    ]
    const site = fenceSite(farm)!
    for (const run of refused) expect(checkFence(site, [run]), JSON.stringify(run)).toBe(FARM_REFUSAL.spotTaken)
    // Its end post may stand against the garden's own.
    expect(checkFence(site, [{ u: u1, v: v0, dir: 'u' }])).not.toBe(FARM_REFUSAL.spotTaken)

    addItem(farm.doc.inventory, 'canteiro-de-margaridas', 1)
    const bed = { x: YARD.u + 1.5, y: YARD.v + 1.5 }
    expect(placeDecoration(farm, 'canteiro-de-margaridas', bed)).toBeNull()
    const placed = farm.doc.layout.placed[0]!
    const cells = cellsOfPiece({ position: placed.position, footprint: footprintAt(farm, placed.position) })
    const middle = cells.find(({ u, v }) => cells.some((cell) => cell.u === u - 1 && cell.v === v))!
    const through: FenceRun = { ...middle, dir: 'v' }
    expect(layFence(farm, FENCE_ITEM.run, [through])).toBe(FARM_REFUSAL.spotTaken)
    expect(storeDecoration(farm, placed.id)).toBeNull()
    expect(layFence(farm, FENCE_ITEM.run, [through])).toBeNull()
    expect(placeDecoration(farm, 'canteiro-de-margaridas', bed)).toBe(FARM_REFUSAL.spotTaken)
    expect(growthGroundFor(farm.doc, farm.wilds)!.fence).toEqual([through])
  })

  it('keeps the garden from growing over a run', () => {
    const farm = farmWith()
    farm.doc.progress.level = 60
    farm.doc.wallet.reis = 1_000_000
    const { u1, v0 } = fenceLines(farm.fieldOrigin!, GARDEN_START)
    expect(layFence(farm, FENCE_ITEM.run, [{ u: u1, v: v0 + 1, dir: 'u' }])).toBeNull()
    let step = buyGardenStep(farm)
    // The first step may add a row; the next one that adds a column meets the run.
    if (typeof step !== 'string') step = buyGardenStep(farm)
    expect(step).toBe(FARM_REFUSAL.fenceBlocked)
    expect(inNextStepsWay(farm).fence).toEqual(farm.doc.layout.fence)
  })

  it('stays out of the buildings, and whole in the yard when the Bolsa is full', () => {
    const farm = farmWith(1, 0)
    const [run] = along('u', YARD.u, YARD.v, 1)
    expect(layFence(farm, FENCE_ITEM.run, [run!])).toBeNull()
    farm.doc.inventory = Array.from({ length: INVENTORY.bagSlots }, (_, k) => ({ itemId: `x${k}`, qty: 1, quality: 0 }))
    expect(storeFence(farm, [run!])).toBe(FARM_REFUSAL.bagFull)
    expect(farm.doc.layout.fence).toEqual([run])
    farm.doc.location.mapId = INTERIOR_MAP.house
    expect(layFence(farm, FENCE_ITEM.run, [run!])).toBe(FARM_REFUSAL.notMovable)
  })
})

function footprintAt(farm: ReturnType<typeof newLayoutFarm>, at: Vec2) {
  const shape = farm.wilds.map!.footprints!.get('canteiro-de-margaridas')!
  return shape.map((point) => ({ x: at.x + point.x, y: at.y + point.y }))
}

describe('fence commands', () => {
  it('reads only edges, a bounded lot of them, and only fence items', () => {
    const runs = along('u', 3, 4, 2)
    expect(parsePlayerCommand({ type: 'cercar', item: FENCE_ITEM.run, runs: [{ ...runs[0], gate: true }] })).toEqual({
      type: 'cercar',
      item: FENCE_ITEM.run,
      runs: [runs[0]],
    })
    expect(parsePlayerCommand({ type: 'guardarCerca', runs })).toEqual({ type: 'guardarCerca', runs })
    for (const bad of [
      [],
      [{ u: 1.5, v: 2, dir: 'u' }],
      [{ u: 1, v: 2, dir: 'x' }],
      along('u', 0, 0, FENCE_BATCH_MAX + 1),
    ])
      expect(parsePlayerCommand({ type: 'cercar', item: FENCE_ITEM.run, runs: bad })).toBeNull()
    expect(parsePlayerCommand({ type: 'cercar', item: 'banco', runs })).toBeNull()
    expect(parsePlayerCommand({ type: 'colocar', decoration: FENCE_ITEM.run, position: { x: 1, y: 1 } })).toBeNull()
  })

  it('takes a line from any of its runs, up to a gap or a corner', () => {
    const line = along('u', 3, 4, 3)
    const fence = [...line, ...along('v', 3, 4, 2), ...along('u', 8, 4, 2)]
    expect(fenceLineOf(fence, line[1]!)).toHaveLength(3)
    expect(fenceLineOf(fence, line[1]!)).toEqual(expect.arrayContaining(line))
  })
})
