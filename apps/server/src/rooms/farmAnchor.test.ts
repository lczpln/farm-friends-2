import {
  addItem,
  cellsOfPiece,
  decorationCandidate,
  FARM_MAP_FILES,
  FARM_PIECE,
  FARM_REFUSAL,
  INTERIOR_MAP,
  isLayoutEmpty,
  MAP_SPAWN,
  MAP_ID,
  movePiece,
  pieceOf,
  placeDecoration,
  withLayout,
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
    expect(movePiece(farm, { map: house.id }, { x: 34, y: 31 })).toBeNull()
    const to = farm.doc.layout.moved[house.id]!
    const map = withLayout(farm.wilds.map!, farm.doc.layout)
    const moved = map.pieces.find((p) => p.id === thermometer.id)!
    expect(moved.footprint).toEqual([])
    expect(moved.position.x - to.x).toBeCloseTo(thermometer.position.x - house.position.x)
    expect(moved.position.y - to.y).toBeCloseTo(thermometer.position.y - house.position.y)
    expect(map.pieces.find((p) => p.id === station.id)?.position).toEqual(station.position)
  })

  it.each(['banco', 'canteiro-de-margaridas', 'fardo-de-feno'] as const)(
    'places %s by the porch and slides over one old cell without claiming a third',
    (frame) => {
      const farm = farmOn(file)
      const map = farm.wilds.map!
      const wanted = { x: 14.5, y: 13.5 }
      addItem(farm.doc.inventory, frame, 1)
      const { piece, refusal } = decorationCandidate(farm, frame, wanted)
      expect(refusal).toBeNull()
      expect(piece.position).toEqual({ x: 15, y: 13.5 })
      expect(placeDecoration(farm, frame, wanted)).toBeNull()
      const ref = { placed: piece.id }
      const placed = pieceOf(map, farm.doc.layout, ref)!
      expect(cellsOfPiece(placed)).toEqual([
        { u: 14, v: 13 },
        { u: 15, v: 13 },
      ])
      expect(movePiece(farm, ref, { x: 14, y: 13.5 })).toBe(FARM_REFUSAL.spotTaken)
      expect(movePiece(farm, ref, { x: 16, y: 13.5 })).toBeNull()
      const restored = farmOn(file)
      restored.doc.layout = JSON.parse(JSON.stringify(farm.doc.layout))
      expect(cellsOfPiece(pieceOf(map, restored.doc.layout, ref)!)).toEqual([
        { u: 15, v: 13 },
        { u: 16, v: 13 },
      ])
      const ground = groundOf(restored)
      for (const x of [15.5, 16.5]) {
        expect(ground.isSquareBlocked(x, 13.5, 0.18)).toBe(true)
        expect(decorationCandidate(restored, 'vaso-de-flor', { x, y: 13.5 }).refusal).toBe(FARM_REFUSAL.spotTaken)
      }
      expect(ground.isSquareBlocked(14.5, 13.5, 0.18)).toBe(false)
      addItem(restored.doc.inventory, 'vaso-de-flor', 1)
      expect(placeDecoration(restored, 'vaso-de-flor', wanted)).toBeNull()
    },
  )
  it('leaves a saved bench untouched until its owner moves it', () => {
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
    expect(piece().position).toEqual({ x: 16, y: 13.5 })
    expect(cellsOfPiece(piece())).toHaveLength(2)
  })

  it('fits the barrel beside the mailbox while refusing the mailbox cell', () => {
    const farm = farmOn(file)
    const barrel = pieceNamed(farm, 'barril')
    const ref = { map: barrel.id }
    expect(movePiece(farm, ref, { x: 14.4, y: 13.2 })).toBeNull()
    const moved = pieceOf(farm.wilds.map!, farm.doc.layout, ref)!
    expect(moved.position).toEqual({ x: 14.4, y: 13.5 })
    expect(cellsOfPiece(moved)).toEqual([{ u: 14, v: 13 }])
    expect(movePiece(farm, ref, { x: 14.4, y: 12.5 })).toBe(FARM_REFUSAL.spotTaken)
    expect(movePiece(farm, ref, barrel.position)).toBeNull()
    expect(isLayoutEmpty(farm.doc.layout)).toBe(true)
  })
  it('moves the house passage and spawn with the corrected pivot', () => {
    const farm = farmOn(file)
    const map = farm.wilds.map!
    const house = pieceNamed(farm, 'casa-pedra')
    expect(movePiece(farm, { map: house.id }, { x: 34, y: 31 })).toBeNull()
    const moved = withLayout(map, farm.doc.layout)
    const at = farm.doc.layout.moved[house.id]!
    const shift = (p: Vec2) => ({ x: p.x + at.x - house.position.x, y: p.y + at.y - house.position.y })
    const door = (m: typeof map) => m.doors.find((d) => d.targetMap === INTERIOR_MAP.house)!.area
    expect(door(moved)).toEqual(door(map).map(shift))
    expect(moved.spawns.get(MAP_SPAWN.farmFromHouse)).toEqual(shift(map.spawns.get(MAP_SPAWN.farmFromHouse)!))
  })

  it('snaps only the overflowing axis of the shipping box, keeping its other offset', () => {
    const farm = farmOn(file)
    const box = pieceNamed(farm, FARM_PIECE.shippingBox)
    expect(movePiece(farm, { map: box.id }, { x: 20.3, y: 27.8 })).toBeNull()
    const at = farm.doc.layout.moved[box.id]!
    expect(at.x).toBe(20.5)
    expect(cellsOfPiece(pieceOf(farm.wilds.map!, farm.doc.layout, { map: box.id })!)).toEqual([{ u: 20, v: 27 }])
    expect(at.y - box.position.y).toBeCloseTo(Math.round(at.y - box.position.y))
  })
})
