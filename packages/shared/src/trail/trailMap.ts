import type { Biome } from '../account/biomes'
import { Ground } from '../ground/Ground'
import { GROUND_TERRAIN } from '../ground/constants'
import type { GroundTileset } from '../ground/GroundTileset'
import type { Vec2 } from '../iso/vector'
import type { GameMap } from '../maps/GameMap'
import { MAP_ID, MAP_SPAWN } from '../maps/mapIds'
import { DEFAULT_SPAWN } from '../maps/mapSchema'
import type { TiledMap } from '../maps/tiled'
import {
  cellNoise,
  cellsOf,
  inRect,
  layCells,
  TiledMapBuilder,
  type CellRect,
  type MapTilesets,
  type Placed,
} from '../maps/TiledMapBuilder'
import { BLOCK_ORDER } from '../world/worldConstants'
import { biomeAt, VILLAGE_POINT } from '../world/worldMap'
import { blockCentroid } from '../world/farmPlacement'
import { TRAIL_BIOME_PIECES, TRAIL_GRASS_PIECE_PER_MILLE, TRAIL_LAYOUT, TRAIL_MAP, TRAIL_PIECE } from './trailConstants'
import type { TrailFarm } from './trailGates'
import { sortByTrailOrder } from './trailRules'

/** A gate on the corridor: its farm and the first of its two cells along u. */
export interface PlannedGate {
  farm: TrailFarm
  u: number
}

/** A reserved lot nobody took yet: closed fence until a new farm's gate is raised on it. */
export interface PlannedLot {
  biome: Biome
  lot: number
  /** The first of the two cells its gate would take. */
  u: number
}

/** A biome's stretch of the corridor, cells u0 to u1 inclusive. */
export interface PlannedStretch {
  biome: Biome
  u0: number
  u1: number
}

/**
 * Where everything on the trail goes, in cells (#337, part 3). The corridor runs along u, north first; the
 * gates stand in a fence line on its -v side, the village road leaves on its +v side. The biomes follow
 * the map, the gates in each one the farms' age; spacing is even (`TRAIL_LAYOUT`), never to scale.
 */
export interface TrailPlan {
  widthTiles: number
  heightTiles: number
  stretches: PlannedStretch[]
  gates: PlannedGate[]
  freeLots: PlannedLot[]
  /** The first of the village road's two cells along u. */
  villageU: number
  /** The gates' row: their door cells and the fence line. */
  gateV: number
  /** The corridor's first row (it is `laneTiles` wide). */
  laneV: number
  /** The village road's last row; its door is the row after, the map's last. */
  roadEndV: number
}

const { borderTiles, gateSpacingTiles, reservedLots, minStretchTiles, endTiles, spurTiles, laneTiles, roadTiles } =
  TRAIL_LAYOUT
/** A fence stretch only this much (in runs) past a whole number of runs takes no extra run: the runs overlap instead. */
const FENCE_SLACK_RUNS = 0.05

/** The biome stretch the village road leaves from: the block at the village's latitude. */
export function villageStretchBiome(): Biome {
  return biomeAt({ x: blockCentroid(BLOCK_ORDER[0]!).x, y: VILLAGE_POINT.y }) ?? BLOCK_ORDER[0]!
}

/** Lays the trail out from every farm on it, in any order: `sortByTrailOrder` places them, as in `TrailReply`. */
export function planTrail(farms: readonly TrailFarm[]): TrailPlan {
  const villageBiome = villageStretchBiome()
  const sorted = sortByTrailOrder(farms)
  const stretches: PlannedStretch[] = []
  const planned: PlannedGate[] = []
  const freeLots: PlannedLot[] = []
  let villageU = 0
  let u = borderTiles + endTiles
  for (const biome of BLOCK_ORDER) {
    const here = sorted.filter((farm) => farm.biome === biome && farm.lot === undefined)
    const hasVillage = biome === villageBiome
    const taken = (here.length + reservedLots + (hasVillage ? 1 : 0)) * gateSpacingTiles
    const length = Math.max(minStretchTiles, taken)
    let at = u + Math.floor((length - taken) / 2) + Math.floor((gateSpacingTiles - laneTiles) / 2)
    // The village road opens its stretch, before every gate: new farms come after the last, so they never move past it.
    if (hasVillage) {
      villageU = at
      at += gateSpacingTiles
    }
    for (const farm of here) {
      planned.push({ farm, u: at })
      at += gateSpacingTiles
    }
    for (let lot = 0; lot < reservedLots; lot++) {
      const farm = farms.find((candidate) => candidate.biome === biome && candidate.lot === lot)
      if (farm) planned.push({ farm, u: at })
      else freeLots.push({ biome, lot, u: at })
      at += gateSpacingTiles
    }
    stretches.push({ biome, u0: u, u1: u + length - 1 })
    u += length
  }
  // The ends of the corridor belong to the first and last stretch, out to the map's edge.
  stretches[0]!.u0 = 0
  const widthTiles = u + endTiles + borderTiles
  stretches[stretches.length - 1]!.u1 = widthTiles - 1
  const gateV = borderTiles
  const laneV = gateV + 1 + spurTiles
  // Reserve a final row for the three-cell threshold beyond the forest edge.
  const heightTiles = laneV + laneTiles + roadTiles + borderTiles + 1
  const roadEndV = heightTiles - 2
  return { widthTiles, heightTiles, stretches, gates: planned, freeLots, villageU, gateV, laneV, roadEndV }
}

/** The reserved lot a new farm of this biome takes on the open trail, or null when its stretch has none left. */
export function freeLotOf(farms: readonly TrailFarm[], biome: Biome): number | null {
  return planTrail(farms).freeLots.find((free) => free.biome === biome)?.lot ?? null
}

/** Whether every trail has this spawn (a door from another map may name it; `de:` ones exist per gate). */
export function isTrailSpawnName(spawn: string): boolean {
  return (
    spawn === TRAIL_MAP.fromFarmSpawn ||
    spawn === TRAIL_MAP.fromVillageSpawn ||
    spawn.startsWith(TRAIL_MAP.fromGateSpawnPrefix)
  )
}

/** The spawn in front of a farm's gate. */
export const gateSpawnOf = (farm: string): string => `${TRAIL_MAP.fromGateSpawnPrefix}${farm}`
/** Where a farm's stall stands on a built trail (#756), if its gate is there. */
export function stallSpotOf(map: Pick<GameMap, 'spawns'>, farm: string): Vec2 | undefined {
  return map.spawns.get(TRAIL_MAP.stallSpotPrefix + farm)
}
/** The door through a farm's gate. */
export const gateDoorOf = (farm: string): string => `${TRAIL_MAP.gateDoorPrefix}${farm}`
/** The farm a gate's door leads to, or null for any other door. */
export function farmOfGateDoor(door: string): string | null {
  return door.startsWith(TRAIL_MAP.gateDoorPrefix) ? door.slice(TRAIL_MAP.gateDoorPrefix.length) : null
}

/**
 * The trail as a Tiled map, the shape every map of the game has (`loadTiledMap`): the same on the server (walking
 * and doors) and the client (drawing), for every player on it (#671). Built at run time from the farms' gates, never
 * stored. Only `ownFarm`, the player's own on their screen, wears the FAZENDA sign: the one thing that differs.
 */
export function buildTrailMap(
  farms: readonly TrailFarm[],
  tilesets: MapTilesets,
  groundTileset: GroundTileset,
  ownFarm?: string,
): TiledMap {
  const plan = planTrail(farms)
  const ground = new Ground(groundTileset, plan.widthTiles, plan.heightTiles, GROUND_TERRAIN.grass)
  const walk = walkableRects(plan)
  for (const rect of walk.paths) layCells(ground, cellsOf(rect), GROUND_TERRAIN.path)
  const map = new TiledMapBuilder(ground, tilesets, "Built at run time from the farms' gates (#337).")

  for (const { farm, u } of plan.gates) addGate(map, plan, farm.farm, u, farm.farm === ownFarm)
  addFence(map, plan)
  // The inner grass corner on the left of the village road stays clear of the foreground canopy.
  const signInset = 2.1
  const signU = plan.villageU - signInset
  const signV = plan.laneV + laneTiles + signInset
  map.addPieces([[TRAIL_PIECE.villageSign, signU, signV]])
  // A free lot keeps its future path clear too, so raising a gate there moves no tree or flower.
  const lotSpurs = plan.freeLots.map(({ u }) => gatePath(plan, u))
  map.addPieces(decor(plan, [...walk.areas, ...lotSpurs], signU, signV))
  for (const rect of blockedRects(plan)) map.addCollision(rect)

  const laneMiddle = plan.laneV + laneTiles / 2
  map.addSpawn(DEFAULT_SPAWN, plan.villageU + 1, laneMiddle)
  map.addSpawn(TRAIL_MAP.fromVillageSpawn, plan.villageU + 1, plan.roadEndV)
  const { stallOffset } = TRAIL_LAYOUT
  for (const { farm, u } of plan.gates) {
    map.addSpawn(gateSpawnOf(farm.farm), u + 1, laneMiddle)
    map.addSpawn(TRAIL_MAP.stallSpotPrefix + farm.farm, u + stallOffset.u, plan.gateV + stallOffset.v)
  }
  for (const { biome, u0, u1 } of plan.stretches) {
    map.addZone(biome, TRAIL_MAP.biomeZoneKind, { u0, v0: 0, u1, v1: plan.heightTiles - 1 })
  }
  const villageDoor = villageThreshold(plan)
  map.addDoor(TRAIL_MAP.villageDoor, villageDoor, MAP_ID.village, MAP_SPAWN.villageFromFarm)
  return map.build()
}

/**
 * A gate in the fence line: the double gate, its door, mailbox and the farm's stall (#756). Only the player's own gate wears the FAZENDA sign
 * (Lucas 2026-12-18): a neighbour's gate is named by its floating tag, so the sign tells at a glance which one is home.
 */
function addGate(map: TiledMapBuilder, plan: TrailPlan, farm: string, u: number, own: boolean): void {
  const { gateV } = plan
  map.addPieces([
    [TRAIL_PIECE.gate, u + 0.5, gateV + 0.5],
    [TRAIL_PIECE.gate, u + 1.5, gateV + 0.5],
  ])
  map.addPieces([[TRAIL_PIECE.mailbox, u + 2.6, gateV + 1.4]], { scenery: true })
  const { stallOffset, farmSignOffset } = TRAIL_LAYOUT
  map.addPieces([[TRAIL_PIECE.stall, u + stallOffset.u, gateV + stallOffset.v]])
  if (own) map.addPieces([[TRAIL_PIECE.farmSign, u + farmSignOffset.u, gateV + farmSignOffset.v]])
  const door = { u0: u, v0: gateV, u1: u + 1, v1: gateV }
  map.addDoor(gateDoorOf(farm), door, MAP_ID.farm, MAP_SPAWN.farmFromVillage)
}

/**
 * The closed fence along the gates' line, open only at the gates (#337: the trail never shows an empty lot). Each
 * stretch between two gates (or a gate and the forest) is filled from post to post: as many runs as it takes, spread
 * evenly so the first and last runs touch the gates' posts (Lucas 2026-12-18: no gap beside a gate). Runs overlap a
 * little rather than leave a hole. A reserved lot is fenced on its own between where its gate's posts will stand, so
 * raising that gate takes away only the runs in its way.
 */
function addFence(map: TiledMapBuilder, plan: TrailPlan): void {
  const runs: Placed[] = []
  const step = TRAIL_LAYOUT.fenceRunTiles
  const starts = [...plan.gates, ...plan.freeLots].map(({ u }) => u).sort((a, b) => a - b)
  const edges = [borderTiles, ...starts.flatMap((u) => [u, u + laneTiles]), plan.widthTiles - borderTiles]
  const spans: [from: number, to: number][] = plan.freeLots.map(({ u }) => [u, u + laneTiles])
  for (let i = 0; i + 1 < edges.length; i += 2) spans.push([edges[i]!, edges[i + 1]!])
  for (const [from, to] of spans) {
    const count = Math.ceil((to - from) / step - FENCE_SLACK_RUNS)
    if (count <= 0) continue
    // Run middles from half a run past `from` to half a run before `to`, evenly spaced.
    const spacing = count === 1 ? 0 : (to - from - step) / (count - 1)
    for (let n = 0; n < count; n++) {
      runs.push([TRAIL_PIECE.fence, count === 1 ? (from + to) / 2 : from + step / 2 + n * spacing, plan.gateV + 0.5])
    }
  }
  map.addPieces(runs)
}

function villageThreshold({ villageU, roadEndV }: TrailPlan): CellRect {
  return { u0: villageU, u1: villageU + 2, v0: roadEndV + 1, v1: roadEndV + 1 }
}

/** The dirt from a gate's door cells down to the corridor. */
function gatePath({ gateV, laneV }: TrailPlan, u: number): CellRect {
  return { u0: u, v0: gateV, u1: u + laneTiles - 1, v1: laneV - 1 }
}

/** The ground the farmer walks: dirt paths (corridor, gate paths, road, door cells) and the grass beside them. */
function walkableRects(plan: TrailPlan): { paths: CellRect[]; areas: CellRect[] } {
  const { gateV, laneV, roadEndV, villageU, widthTiles } = plan
  const lane = { u0: borderTiles, v0: laneV, u1: widthTiles - borderTiles - 1, v1: laneV + laneTiles - 1 }
  const road = { u0: villageU, v0: laneV + laneTiles, u1: villageU + laneTiles - 1, v1: roadEndV }
  const spurs = plan.gates.map(({ u }) => gatePath(plan, u))
  const verge = { u0: borderTiles, v0: gateV + 1, u1: widthTiles - borderTiles - 1, v1: laneV - 1 }
  return { paths: [lane, road, villageThreshold(plan), ...spurs], areas: [verge, lane, road, ...spurs] }
}

/** Everything off the walkable ground (the forest), as collision over whole cells. */
function blockedRects(plan: TrailPlan): CellRect[] {
  const { widthTiles, heightTiles, gateV, laneV, villageU } = plan
  const lastU = widthTiles - 1
  const lastV = heightTiles - 1
  const insideU1 = widthTiles - borderTiles - 1
  const roadsideV0 = laneV + laneTiles
  const gateRow = plan.gates.map(({ u }) => u)
  const rects: CellRect[] = [
    { u0: 0, v0: 0, u1: lastU, v1: gateV - 1 },
    { u0: 0, v0: gateV, u1: borderTiles - 1, v1: lastV },
    { u0: insideU1 + 1, v0: gateV, u1: lastU, v1: lastV },
    { u0: borderTiles, v0: roadsideV0, u1: villageU - 1, v1: lastV },
    { u0: villageU + laneTiles, v0: roadsideV0, u1: insideU1, v1: plan.roadEndV },
    { u0: villageThreshold(plan).u1 + 1, v0: lastV, u1: insideU1, v1: lastV },
  ]
  // The fence line is ground behind the fence, except the gates' own cells.
  let from = borderTiles
  for (const u of [...gateRow].sort((a, b) => a - b)) {
    if (u > from) rects.push({ u0: from, v0: gateV, u1: u - 1, v1: gateV })
    from = u + laneTiles
  }
  if (from <= insideU1) rects.push({ u0: from, v0: gateV, u1: insideU1, v1: gateV })
  return rects
}

/** The biome forest off the walkable ground and a few grass pieces on it, the same on every build. */
function decor(plan: TrailPlan, areas: readonly CellRect[], signU: number, signV: number): Placed[] {
  const placed: Placed[] = []
  const { treeClearBackTiles: back, treeClearFrontTiles: front } = TRAIL_LAYOUT
  // Reserve the sign’s cell for canopy clearance only. It remains outside the walkable road.
  const su = Math.floor(signU)
  const sv = Math.floor(signV)
  const clearings = [...areas, { u0: su, u1: su, v0: sv, v1: sv }]
  const nearClearing = (u: number, v: number) =>
    clearings.some(
      (rect) => u > rect.u0 - back && u < rect.u1 + 1 + front && v > rect.v0 - back && v < rect.v1 + 1 + front,
    )
  const lots = [...plan.gates, ...plan.freeLots].map(({ u }) => spurOf(plan, u))
  const biomeAtU = (u: number) =>
    plan.stretches.find((stretch) => u >= stretch.u0 && u <= stretch.u1 + 1)?.biome ?? BLOCK_ORDER[0]!
  const step = TRAIL_LAYOUT.treeSpacingTiles
  for (let v = step / 2; v < plan.heightTiles - 1; v += step) {
    for (let u = step / 2; u < plan.widthTiles; u += step) {
      const noise = cellNoise(Math.round(u * 10), Math.round(v * 10))
      const ju = u + ((noise % 7) - 3) / 8
      const jv = v + (((noise >> 3) % 7) - 3) / 8
      if (nearClearing(ju, jv)) continue
      const forest = TRAIL_BIOME_PIECES[biomeAtU(ju)].forest
      placed.push([forest[noise % forest.length]!, ju, jv])
    }
  }
  for (const rect of areas) {
    for (const [u, v] of cellsOf(rect)) {
      const noise = cellNoise(u, v)
      if (noise >= TRAIL_GRASS_PIECE_PER_MILLE || lots.some((lot) => inRect(lot, u, v))) continue
      if (v >= plan.laneV && v < plan.laneV + laneTiles) continue
      const grass = TRAIL_BIOME_PIECES[biomeAtU(u)].grass
      placed.push([grass[noise % grass.length]!, u + 0.5, v + 0.5])
    }
  }
  return placed
}

/** The ground a gate keeps free of grass pieces: its path, and its stall on the left. */
function spurOf(plan: TrailPlan, u: number): CellRect {
  return { u0: u + Math.floor(TRAIL_LAYOUT.stallOffset.u) - 1, v0: plan.gateV, u1: u + laneTiles, v1: plan.laneV - 1 }
}
