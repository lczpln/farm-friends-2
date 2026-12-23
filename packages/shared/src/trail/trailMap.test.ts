import { describe, expect, it } from 'vitest'
import { GROUND_TERRAIN } from '../ground/constants'
import { GroundTileset } from '../ground/GroundTileset'
import { makeTestTilesetData } from '../ground/testTileset'
import { loadTiledMap } from '../maps/loadTiledMap'
import { doorAt, doorCentre } from '../maps/doors'
import { trailBiomeAt } from './trailSky'
import { MAP_ID } from '../maps/mapIds'
import { MAP_PROPERTY } from '../maps/mapSchema'
import type { MapTilesets } from '../maps/TiledMapBuilder'
import { blockCentroid, BLOCK_ORDER, VILLAGE_POINT } from '../world'
import { TRAIL_BIOME_PIECES, TRAIL_LAYOUT, TRAIL_MAP, TRAIL_PIECE } from './trailConstants'
import { TRAIL_GATE_KIND, type TrailGate, type TrailGateKind } from './trailGates'
import { buildTrailMap, gateDoorOf, gateSpawnOf, planTrail, villageStretchBiome } from './trailMap'

const frames = [
  ...Object.values(TRAIL_PIECE),
  ...Object.values(TRAIL_BIOME_PIECES).flatMap(({ forest, grass }) => [...forest, ...grass]),
]
const tilesets: MapTilesets = {
  ground: { tilecount: 10 },
  pieces: {
    tiles: [...new Set(frames)].map((frame, id) => ({
      id,
      image: `${frame}.png`,
      imagewidth: 64,
      imageheight: 64,
      properties: [{ name: MAP_PROPERTY.frame, value: frame }],
    })),
  },
}
const groundTileset = new GroundTileset(makeTestTilesetData(Object.values(GROUND_TERRAIN)))

const gate = (kind: TrailGateKind, farm: string, biome: TrailGate['biome'], south = 0): TrailGate => {
  const centre = blockCentroid(biome)
  return { kind, owner: farm, farm, biome, world: { x: centre.x, y: centre.y + south }, online: false }
}

describe('the trail map (#337, part 3)', () => {
  const gates = [
    gate(TRAIL_GATE_KIND.own, 'Minha', 'campo'),
    gate(TRAIL_GATE_KIND.friend, 'Bia', 'serra'),
    gate(TRAIL_GATE_KIND.friend, 'Caio', 'mata', 0.5),
    gate(TRAIL_GATE_KIND.friend, 'Rita', 'mata', -0.5),
    gate(TRAIL_GATE_KIND.suggested, 'Duda', 'rio', 0.9),
  ]

  it('runs the biomes north to south and every gate inside its stretch, by latitude', () => {
    const plan = planTrail(gates)
    expect(plan.stretches.map((stretch) => stretch.biome)).toEqual(BLOCK_ORDER)
    const order = [...plan.gates].sort((a, b) => a.u - b.u).map(({ gate }) => gate.farm)
    expect(order).toEqual(['Bia', 'Minha', 'Duda', 'Rita', 'Caio'])
    for (const { gate, u } of plan.gates) {
      const stretch = plan.stretches.find((candidate) => candidate.biome === gate.biome)!
      expect(u).toBeGreaterThanOrEqual(stretch.u0)
      expect(u + TRAIL_LAYOUT.laneTiles - 1).toBeLessThanOrEqual(stretch.u1)
    }
  })

  it('puts the village road in the stretch at the village latitude, before the gates south of it', () => {
    const plan = planTrail(gates)
    const stretch = plan.stretches.find((candidate) => candidate.biome === villageStretchBiome())!
    expect(plan.villageU).toBeGreaterThanOrEqual(stretch.u0)
    const duda = plan.gates.find(({ gate }) => gate.farm === 'Duda')!
    expect(duda.gate.world.y).toBeGreaterThan(VILLAGE_POINT.y)
    expect(plan.villageU).toBeLessThan(duda.u)
  })

  it('keeps an empty biome stretch at its least length, so it still shows', () => {
    const plan = planTrail([gate(TRAIL_GATE_KIND.own, 'Minha', 'campo')])
    const inner = plan.stretches.slice(1, -1)
    for (const stretch of inner)
      expect(stretch.u1 - stretch.u0 + 1).toBeGreaterThanOrEqual(TRAIL_LAYOUT.minStretchTiles)
  })

  it('opens a door through every gate (own, friends’, suggested) and one to the village', () => {
    const map = loadTiledMap(buildTrailMap(gates, tilesets, groundTileset))
    const doors = Object.fromEntries(map.doors.map((door) => [door.name, door.targetMap]))
    expect(doors).toEqual({
      [TRAIL_MAP.homeDoor]: MAP_ID.farm,
      [gateDoorOf('Bia')]: MAP_ID.farm,
      [gateDoorOf('Caio')]: MAP_ID.farm,
      [gateDoorOf('Duda')]: MAP_ID.farm,
      [gateDoorOf('Rita')]: MAP_ID.farm,
      [TRAIL_MAP.villageDoor]: MAP_ID.village,
    })
    for (const spawn of [
      TRAIL_MAP.fromFarmSpawn,
      TRAIL_MAP.fromVillageSpawn,
      gateSpawnOf('Bia'),
      gateSpawnOf('Caio'),
      gateSpawnOf('Duda'),
    ]) {
      const at = map.spawns.get(spawn)!
      expect(map.collision.isBlockedAt(at.x, at.y)).toBe(false)
    }
    expect(map.zones.map((zone) => zone.name)).toEqual(BLOCK_ORDER)
  })

  it('exposes exactly three passage cells beyond the last row and returns inside the road', () => {
    const map = loadTiledMap(buildTrailMap(gates, tilesets, groundTileset))
    const { villageU, roadEndV, heightTiles, widthTiles } = planTrail(gates)
    const open = []
    for (let u = 0; u < widthTiles; u++) {
      const point = { x: u + 0.5, y: heightTiles - 0.5 }
      const door = doorAt(map, point)
      if (!map.collision.isBlockedAt(point.x, point.y)) open.push(u)
      expect(door?.name).toBe(u >= villageU && u < villageU + 3 ? TRAIL_MAP.villageDoor : undefined)
    }
    expect(open).toEqual([villageU, villageU + 1, villageU + 2])
    const arrival = map.spawns.get(TRAIL_MAP.fromVillageSpawn)!
    expect(arrival.y).toBe(roadEndV)
    expect(doorAt(map, arrival)).toBeUndefined()
    expect(map.collision.isBlockedAt(arrival.x, arrival.y)).toBe(false)
  })

  it('puts the FAZENDA sign at the player’s own gate only (Lucas: a neighbour is named by its tag)', () => {
    const map = loadTiledMap(buildTrailMap(gates, tilesets, groundTileset))
    const signs = map.pieces.filter((piece) => piece.piece === TRAIL_PIECE.farmSign)
    const mailboxes = map.pieces.filter((piece) => piece.piece === TRAIL_PIECE.mailbox)
    expect(signs).toHaveLength(1)
    expect(mailboxes).toHaveLength(gates.length)
    expect(mailboxes.every((mailbox) => mailbox.scenery === true)).toBe(true)
    const home = doorCentre(map.doors.find((door) => door.name === TRAIL_MAP.homeDoor)!)
    expect(Math.abs(signs[0]!.position.x - home.x)).toBeLessThan(3)
  })

  it('marks the inner grass corner without obstructing the village road', () => {
    const map = loadTiledMap(buildTrailMap(gates, tilesets, groundTileset))
    const { villageU, laneV } = planTrail(gates)
    const roadStart = laneV + TRAIL_LAYOUT.laneTiles
    const signs = map.pieces.filter((piece) => piece.piece === TRAIL_PIECE.villageSign)
    expect(signs).toHaveLength(1)
    const { x, y } = signs[0]!.position
    expect(x).toBeLessThan(villageU - 2)
    expect(y).toBeGreaterThan(roadStart + 2)
    expect(map.collision.isBlockedAt(x, y)).toBe(true)
    expect(Math.hypot(x - villageU, y - roadStart)).toBeLessThan(3)
    expect(map.collision.isBlockedAt(villageU + 1, y)).toBe(false)
    const forest = new Set<string>(Object.values(TRAIL_BIOME_PIECES).flatMap((pieces) => [...pieces.forest]))
    for (const { piece, position } of map.pieces) {
      if (forest.has(piece)) expect(Math.hypot(position.x - x, position.y - y)).toBeGreaterThan(2)
    }
  })

  it('closes the fence right up to every gate, without holes (Lucas: no gap beside a gate)', () => {
    const map = loadTiledMap(buildTrailMap(gates, tilesets, groundTileset))
    const step = TRAIL_LAYOUT.fenceRunTiles
    const runs = map.pieces
      .filter((piece) => piece.piece === TRAIL_PIECE.fence)
      .map((piece) => piece.position.x)
      .sort((a, b) => a - b)
    const gateStarts = map.pieces
      .filter((piece) => piece.piece === TRAIL_PIECE.gate)
      .map((piece) => piece.position.x - 0.5)
      .filter((u, index, all) => !all.includes(u - 1))
    expect(gateStarts).toHaveLength(gates.length)
    const near = (u: number) => runs.some((x) => Math.abs(x - u) < 1e-6)
    for (const u of gateStarts) {
      expect(near(u - step / 2)).toBe(true)
      expect(near(u + TRAIL_LAYOUT.laneTiles + step / 2)).toBe(true)
      expect(runs.filter((x) => x > u - step / 2 + 1e-6 && x < u + TRAIL_LAYOUT.laneTiles + step / 2 - 1e-6)).toEqual(
        [],
      )
    }
    for (let i = 0; i + 1 < runs.length; i++) {
      const gap = runs[i + 1]! - runs[i]!
      const acrossGate = gateStarts.some((u) => runs[i]! < u && runs[i + 1]! > u)
      if (!acrossGate) expect(gap).toBeLessThanOrEqual(step + 1e-6)
    }
  })

  it('builds the same map from the same gates in any order (server and client agree)', () => {
    const one = buildTrailMap(gates, tilesets, groundTileset)
    const other = buildTrailMap([...gates].reverse(), tilesets, groundTileset)
    expect(JSON.stringify(other)).toBe(JSON.stringify(one))
  })

  it('tells which biome stretch a point of the lane stands in (the biome sign, part 4)', () => {
    const map = loadTiledMap(buildTrailMap(gates, tilesets, groundTileset))
    const plan = planTrail(gates)
    const laneMiddle = plan.laneV + TRAIL_LAYOUT.laneTiles / 2
    for (const stretch of plan.stretches) {
      expect(trailBiomeAt(map, { x: (stretch.u0 + stretch.u1 + 1) / 2, y: laneMiddle })).toBe(stretch.biome)
    }
    expect(trailBiomeAt(map, { x: -5, y: laneMiddle })).toBeUndefined()
  })
})
