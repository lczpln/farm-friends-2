import {
  addItem,
  DECORATION,
  FARM_MAP_FILES,
  FARM_PIECE,
  FARM_REFUSAL,
  INTERIOR_MAP,
  isLayoutEmpty,
  isPlaceableId,
  isTiedToGate,
  MAP_SPAWN,
  MAP_ID,
  movePiece,
  pieceOf,
  PLACE_STEP_TILES,
  placeDecoration,
  withLayout,
  type MapPiece,
  type Vec2,
} from '@ff2/shared'
import { beforeAll, describe, expect, it } from 'vitest'
import { loadFarmWorlds, type FarmWorlds } from './farmWorld'
import { newLayoutFarm, pieceNamed, groundOf } from './farmLayoutFixture'

let worlds: FarmWorlds
beforeAll(async () => {
  worlds = await loadFarmWorlds()
})

const farmOn = (file: (typeof FARM_MAP_FILES)[number]) => newLayoutFarm(worlds, file)

/** How far the steps of the house come out of its deck (tiles). */
const HOUSE_STEPS_TILES = 0.48

/** Places along an axis, `step` tiles apart. */
const quarters = (from: number, to: number, step = PLACE_STEP_TILES) =>
  Array.from({ length: Math.floor((to - from) / step) + 1 }, (_, i) => from + i * step)

describe.each(FARM_MAP_FILES)('placement anchors on %s (#576)', (file) => {
  it('keeps the empty station site walkable until the weather station is built', () => {
    const farm = farmOn(file)
    const piece = pieceNamed(farm, 'estacao')
    const x = piece.footprint.reduce((sum, p) => sum + p.x, 0) / piece.footprint.length
    const y = piece.footprint.reduce((sum, p) => sum + p.y, 0) / piece.footprint.length
    expect(groundOf(farm).isSquareBlocked(x, y, 0.1)).toBe(false)
    farm.doc.repairs.estacao = 1
    expect(groundOf(farm).isSquareBlocked(x, y, 0.1)).toBe(true)
  })

  it('carries the wall thermometer with the house on reload and leaves the station at its site', () => {
    const farm = farmOn(file)
    const house = pieceNamed(farm, FARM_PIECE.house)
    const thermometer = pieceNamed(farm, 'termometro')
    const station = pieceNamed(farm, 'estacao')
    expect(movePiece(farm, { map: house.id }, { x: 34, y: 27 })).toBeNull()
    const to = farm.doc.layout.moved[house.id]!
    const map = withLayout(farm.wilds.map!, farm.doc.layout)
    const moved = map.pieces.find((p) => p.id === thermometer.id)!
    expect(moved.footprint).toEqual([])
    expect(moved.position.x - to.x).toBeCloseTo(thermometer.position.x - house.position.x)
    expect(moved.position.y - to.y).toBeCloseTo(thermometer.position.y - house.position.y)
    expect(map.pieces.find((p) => p.id === station.id)?.position).toEqual(station.position)
  })

  it('leaves what was placed on whole squares where it is until its owner moves it', () => {
    const farm = farmOn(file)
    const { layout } = farm.doc
    const id = layout.nextPlacedId++
    const position = { x: 16.5, y: 13.5 }
    layout.placed.push({ id, frame: 'banco', position, map: MAP_ID.farm })
    const piece = () => pieceOf(farm.wilds.map!, layout, { placed: id })!
    expect(piece().position).toEqual(position)
    expect(movePiece(farm, { placed: id }, position)).toBeNull()
    expect(piece().position).toEqual(position)
    expect(movePiece(farm, { placed: id }, { x: 15.5, y: 13.5 })).toBeNull()
    expect(piece().position).toEqual({ x: 15.625, y: 13.5 })
  })

  it('stands the chest and the barrel against the deck of the house, and leaves its steps free', () => {
    const farm = farmOn(file)
    const house = pieceNamed(farm, FARM_PIECE.house)
    const { x, y } = house.position
    const front = Math.max(...house.footprint.map((point) => point.y)) - HOUSE_STEPS_TILES
    for (const [frame, at] of [
      [FARM_PIECE.chest, x + 0.8],
      ['barril', x - 1.5],
    ] as const) {
      const ref = { map: pieceNamed(farm, frame).id }
      const spots = quarters(front - 0.5, front + 1).filter((v) => !movePiece(farm, ref, { x: at, y: v }))
      expect(movePiece(farm, ref, { x: at, y: Math.min(...spots) }), frame).toBeNull()
      const back = Math.min(...pieceOf(farm.wilds.map!, farm.doc.layout, ref)!.footprint.map((point) => point.y))
      expect(back, frame).toBeGreaterThanOrEqual(front - 1e-6)
      expect(back - front, frame).toBeLessThan(PLACE_STEP_TILES)
      expect(movePiece(farm, ref, { x: x - 0.4, y: y + 3.6 }), frame).toBe(FARM_REFUSAL.spotTaken)
    }
  })

  it('goes a quarter of a square at a time and back to exactly where the map has it', () => {
    const farm = farmOn(file)
    const barrel = pieceNamed(farm, 'barril')
    const ref = { map: barrel.id }
    const stops = new Set(
      quarters(22, 23.5, 1 / 16).map((x) => {
        expect(movePiece(farm, ref, { x, y: 32.5 })).toBeNull()
        return pieceOf(farm.wilds.map!, farm.doc.layout, ref)!.position.x
      }),
    )
    const [first, ...rest] = [...stops].sort((a, b) => a - b)
    rest.forEach((x, i) => expect(x - first!).toBeCloseTo((i + 1) * PLACE_STEP_TILES))
    expect(rest.length).toBeGreaterThan(4)
    expect(movePiece(farm, ref, barrel.position)).toBeNull()
    expect(isLayoutEmpty(farm.doc.layout)).toBe(true)
  })
  it('moves the house passage and spawn with the corrected pivot', () => {
    const farm = farmOn(file)
    const map = farm.wilds.map!
    const house = pieceNamed(farm, 'casa-pedra')
    expect(movePiece(farm, { map: house.id }, { x: 34, y: 27 })).toBeNull()
    const moved = withLayout(map, farm.doc.layout)
    const at = farm.doc.layout.moved[house.id]!
    const shift = (p: Vec2) => ({ x: p.x + at.x - house.position.x, y: p.y + at.y - house.position.y })
    const door = (m: typeof map) => m.doors.find((d) => d.targetMap === INTERIOR_MAP.house)!.area
    expect(door(moved)).toEqual(door(map).map(shift))
    expect(moved.spawns.get(MAP_SPAWN.farmFromHouse)).toEqual(shift(map.spawns.get(MAP_SPAWN.farmFromHouse)!))
  })
})

it('leaves less than a quarter of a square between two of the same decoration side by side', () => {
  const farm = farmOn('farm')
  const { inventory, layout } = farm.doc
  for (const { id } of farm.wilds.all()) farm.doc.wilds[id] = { stage: null, hits: 0, regrowAt: null, at: null }
  const clearing = { x: 30, y: 23.5 }
  const spread = (piece: MapPiece, axis: 'x' | 'y') => piece.footprint.map((point) => point[axis])
  for (const { id: frame } of DECORATION) {
    if (!isPlaceableId(frame) || isTiedToGate(frame)) continue
    for (const axis of ['x', 'y'] as const) {
      addItem(inventory, frame, 2)
      expect(placeDecoration(farm, frame, clearing), frame).toBeNull()
      const beside = quarters(0, 4).find(
        (away) => !placeDecoration(farm, frame, { ...clearing, [axis]: clearing[axis] + away }),
      )
      expect(beside, frame).toBeDefined()
      const [one, two] = layout.placed.map(({ id }) => pieceOf(farm.wilds.map!, layout, { placed: id })!)
      const gap = Math.min(...spread(two!, axis)) - Math.max(...spread(one!, axis))
      expect(gap, `${frame} ${axis}`).toBeGreaterThan(-1e-6)
      expect(gap, `${frame} ${axis}`).toBeLessThan(PLACE_STEP_TILES)
      layout.placed = []
    }
  }
})
