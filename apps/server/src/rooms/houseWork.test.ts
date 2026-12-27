import {
  doorCentre,
  FARM_MAP_FILES,
  FARM_PIECE,
  FARM_REFUSAL,
  findPath,
  FOOTPRINT_HALF_SIZE_TILES,
  houseWorkSite,
  isByHouseWork,
  isUnderWork,
  MAP_SPAWN,
  movePiece,
  settleBuilds,
  startBuild,
  visitorEntry,
  withLayout,
  type CollisionGrid,
  type GameMap,
  type MapPiece,
  type Vec2,
} from '@ff2/shared'
import { beforeAll, describe, expect, it } from 'vitest'
import { groundOf, newLayoutFarm, pieceNamed } from './farmLayoutFixture'
import { loadFarmWorlds, type FarmWorlds } from './farmWorld'

let worlds: FarmWorlds
beforeAll(async () => {
  worlds = await loadFarmWorlds()
})

const KITCHEN = { repair: 'casa', level: 1 } as const

/** The farm as it is laid out now: its map, the ground it blocks, the house and where Tio comes in. */
function yardOf(farm: ReturnType<typeof newLayoutFarm>) {
  const collision = groundOf(farm)
  const map: GameMap = { ...withLayout(farm.wilds.map!, farm.doc.layout, collision), collision }
  const house = map.pieces.find((piece) => piece.piece === FARM_PIECE.house)!
  const gate = visitorEntry(map.spawns.get(MAP_SPAWN.farmFromVillage)!, map.doors[0], (at) => canStand(collision, at))
  return { map, collision, house, gate }
}

const canStand = (grid: CollisionGrid, at: Vec2) => !grid.isSquareBlocked(at.x, at.y, FOOTPRINT_HALF_SIZE_TILES)

/** Blocks the ground all round the house, this far out of its walls. */
function shutIn(grid: CollisionGrid, house: MapPiece, out: number): void {
  const us = house.footprint.map((point) => point.x)
  const vs = house.footprint.map((point) => point.y)
  const [u0, u1] = [Math.min(...us) - out, Math.max(...us) + out]
  const [v0, v1] = [Math.min(...vs) - out, Math.max(...vs) + out]
  for (const [a, b, c, d] of [
    [u0 - 1, v0 - 1, u0, v1 + 1],
    [u1, v0 - 1, u1 + 1, v1 + 1],
    [u0, v0 - 1, u1, v0],
    [u0, v1, u1, v1 + 1],
  ] as const)
    grid.blockPolygon([
      { x: a, y: b },
      { x: c, y: b },
      { x: c, y: d },
      { x: a, y: d },
    ])
}

describe.each(FARM_MAP_FILES)('renovating the house on %s (#201)', (file) => {
  it('puts the scaffold on clear ground beside a wall, away from the door, with Tio able to walk to it', () => {
    const farm = newLayoutFarm(worlds, file)
    const { map, collision, house, gate } = yardOf(farm)
    const { place, scaffold, stand } = houseWorkSite(map, house, gate)
    expect(scaffold).not.toBeNull()
    for (const du of [-0.5, 0, 0.5])
      for (const dv of [-0.5, 0, 0.5])
        expect(collision.isBlockedAt(place.x + du * scaffold!.x, place.y + dv * scaffold!.y)).toBe(false)
    expect(findPath(collision, gate, stand).length).toBeGreaterThan(0)
    // The door is on the front (+v) wall: neither the scaffold nor Tio passes that wall's line.
    const front = Math.max(...house.footprint.map((point) => point.y))
    expect(place.y + scaffold!.y / 2).toBeLessThanOrEqual(front)
    expect(stand.y).toBeLessThanOrEqual(front)
    expect(isByHouseWork(house, stand, 0)).toBe(true)
    expect(isByHouseWork(house, doorCentre(map.doors[0]!), 0)).toBe(false)
  })

  it('works on without a scaffold where the house is shut in, and from the gate where nobody gets near it', () => {
    const { map, collision, house, gate } = yardOf(newLayoutFarm(worlds, file))
    // Room for a person all round it, never for the scaffold too.
    shutIn(collision, house, 1.2)
    const beside = { x: Math.max(...house.footprint.map((point) => point.x)) + 0.6, y: house.position.y }
    const site = houseWorkSite(map, house, beside)
    expect(site.scaffold).toBeNull()
    expect(canStand(collision, site.stand)).toBe(true)
    expect(houseWorkSite(map, house, gate)).toEqual({ place: house.position, scaffold: null, stand: gate })
  })

  it('keeps the house where it stands during the job only, and lets everything else move', () => {
    const farm = newLayoutFarm(worlds, file)
    const { doc } = farm
    const house = pieceNamed(farm, FARM_PIECE.house)
    const to = { x: house.position.x, y: house.position.y + 1 }
    expect(startBuild(doc, KITCHEN, null, farm.now)).toBeNull()
    expect(isUnderWork(doc, house)).toBe(true)
    expect(movePiece(farm, { map: house.id }, to)).toBe(FARM_REFUSAL.workBusy)
    const chest = pieceNamed(farm, FARM_PIECE.chest)
    expect(movePiece(farm, { map: chest.id }, chest.position)).toBeNull()
    settleBuilds(doc, doc.builds[0]!.readyAt)
    expect(doc.repairs.casa).toBe(1)
    expect(isUnderWork(doc, house)).toBe(false)
    expect(movePiece(farm, { map: house.id }, to)).not.toBe(FARM_REFUSAL.workBusy)
  })
})
