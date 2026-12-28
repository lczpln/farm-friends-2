import { treeForFrame } from '../items/treeSapling'
import { GARDEN_START } from '../farming/garden'
import { fenceCellsOf, fenceLines } from '../farming/gardenFence'
import { SECOND_BICA_ID } from '../layout/gardenLayout'
import { bicaAtLevel, isEmptySite } from '../repairs/repairPieces'
import type { Biome } from '../account/biomes'
import { BIOME_PACE } from '../constants/biomePace'
import { DAY_MS, HOUR_MS } from '../constants/time'
import type { FarmContext } from '../farming/plots'
import { GROUND_TERRAIN } from '../ground/constants'
import type { Ground } from '../ground/Ground'
import type { MapPiece } from '../maps/GameMap'
import type { PlayerDoc, WildPlace } from '../player/PlayerDoc'
import { isFallenTree } from './fallenTrees'
import { pieceAt } from './wildCollision'
import { splitsCells } from '../layout/fences'
import { isLayoutEmpty, withLayout } from '../layout/layout'
import { cellOf, cellsOfPiece, growthGroundOf, type Cell, type GrowthGround } from './growthGround'
import { coverOf, GROWING_BOXES, isHiddenBehind, type Cover } from './pieceBoxes'
import { WILD_FRAME } from './wildSheets'
import { grownPiece, grownSpots, placedSpot, wildNow, type WildSpot, type WildSpots } from './wildSpots'

/**
 * Wild things grow by themselves on free grass (Lucas 2026-12-15, #209 "Wild regrowth" and "O 3", #147): every
 * Brasília hour the server's dice draw how many grow (Poisson), each on a free grass cell picked at random, up to a cap.
 * Hours the owner was away are drawn at once when the farm is next seen. Numbers from the sim on farm.tmj.
 */
export interface WildGrowthRule {
  /** The frame that grows. */
  frame: string
  /** The big frame that grows instead now and then, with `bigOdds`, while fewer than `bigCap` stand. */
  bigFrame: string | null
  bigOdds: number
  bigCap: number
  /** No more grow while this many stand (the map's own included). */
  cap: number
  /** Cells (Chebyshev) kept between two of them. */
  spacing: number
}

/** Rocks: at most 25 standing, of them 5 big (one in five grows big), 3 cells apart (#147). How often: BIOME_PACE. */
export const ROCK_GROWTH: WildGrowthRule = {
  frame: WILD_FRAME.smallRock,
  bigFrame: WILD_FRAME.bigRock,
  bigOdds: 1 / 5,
  bigCap: 5,
  cap: 25,
  spacing: 3,
}

/** Weeds: at most 30 standing, 2 cells apart (#148). How often: BIOME_PACE. */
export const WEEDS_GROWTH: WildGrowthRule = {
  frame: WILD_FRAME.weeds,
  bigFrame: null,
  bigOdds: 0,
  bigCap: 0,
  cap: 30,
  spacing: 2,
}

const HOURS_PER_DAY = DAY_MS / HOUR_MS
const HOURS_PER_WEEK = 7 * HOURS_PER_DAY

/** What grows by itself on a farm of this biome (#361), drawn in this order every hour, and how many an hour on average. */
export function wildGrowthOf(biome: Biome): { rule: WildGrowthRule; perHour: number }[] {
  const pace = BIOME_PACE[biome]
  return [
    { rule: ROCK_GROWTH, perHour: pace.rocksPerWeek / HOURS_PER_WEEK },
    { rule: WEEDS_GROWTH, perHour: pace.weedsPerDay / HOURS_PER_DAY },
  ]
}

/** Free cells drawn for each new thing; it takes the one farthest from its kin (#147, from the sim). */
export const GROWTH_CANDIDATES = 8
/**
 * The most hours drawn at once. Two months away already fill every cap many times over; the bound keeps the Poisson
 * draw's sums in range.
 */
export const MAX_DRAWN_HOURS = 60 * 24

/** The whole epoch hour a time falls in (Brasília is a whole number of hours from UTC, so its hours start together). */
export function epochHourOf(now: number): number {
  return Math.floor(now / HOUR_MS)
}

/** A Poisson count with this mean from one roll in [0, 1) (inverse of its distribution). */
export function poissonCount(mean: number, roll: number): number {
  let count = 0
  let chance = Math.exp(-mean)
  let below = chance
  while (roll >= below && chance > 0) {
    count += 1
    chance *= mean / count
    below += chance
  }
  return count
}

/** A wild thing standing now, as the draw sees it: where it stands, what it is and the cells it takes. */
export interface Standing {
  /** Its `wilds` key. */
  id: number
  /** The frame of its spot (the map's piece, or what grew); `stage` is what stands there now. */
  frame: string
  stage: string
  foot: Cell
  cells: Cell[]
  /** Whether it has a footprint, so it blocks the farmer (weeds and twigs have none). */
  solid: boolean
  /** Its picture, when it is tall enough to hide what grows behind it (a tree's crown). */
  cover: Cover | null
}

/**
 * Grows what the hours since the last draw bring (the farm's tick). Returns the doc keys of the things that grew, in
 * order. The first time a farm is seen only starts the count. `farmers` are where farmers stand now (nothing grows
 * on them).
 */
export function growWilds(ctx: FarmContext, farmers: readonly WildPlace[]): number[] {
  const { doc, wilds } = ctx
  const hour = epochHourOf(ctx.now)
  const drawn = doc.wildGrowth.drawnHour
  doc.wildGrowth.drawnHour = Math.max(hour, drawn ?? hour)
  if (drawn === null || hour <= drawn || !wilds?.growth) return []
  const hours = Math.min(MAX_DRAWN_HOURS, hour - drawn)
  const random = ctx.random ?? Math.random
  const { grass, standing } = freeGrassNow(ctx, wilds, wilds.growth, farmers)
  const grown: number[] = []
  for (const { rule, perHour } of wildGrowthOf(doc.farm.biome)) {
    const count = poissonCount(perHour * hours, random())
    for (let i = 0; i < count; i++) {
      const thing = growOne(doc, wilds, grass, standing, rule, random)
      if (thing === null) continue
      grown.push(thing)
    }
  }
  return grown
}

/**
 * The free grass of a farm now and what stands on it (growing, #147, planting a tree seed, #150, and what a storm
 * leaves, #305). `except`: a wild thing whose ground counts as free (the tree a storm is about to blow down).
 * `tightBeside`: the things whose own cells are taken while the grass beside them stays free (weeds and trees beside a
 * planted tree); by default nothing goes beside anything.
 */
export function freeGrassNow(
  ctx: FarmContext,
  wilds: WildSpots,
  growth: GrowthGround,
  farmers: readonly WildPlace[],
  except?: number,
  tightBeside: (thing: Standing) => boolean = () => false,
): { grass: FreeGrass; standing: Standing[] } {
  const grass = new FreeGrass(growthGroundFor(ctx.doc, wilds) ?? growth, ctx.ground, farmers)
  const standing = standingWilds(ctx, wilds)
  for (const thing of standing) {
    if (thing.id === except) continue
    if (tightBeside(thing)) grass.takeOnly(thing.cells)
    else grass.takeAll(thing.cells)
  }
  return { grass, standing }
}

/**
 * The ground for growing with the doc's layout (#257): pieces the owner moved or placed take their new cells, not the
 * map's, and the empty site of the weather station takes none. The map's own (built once) when it already says all that.
 */
export function growthGroundFor(doc: PlayerDoc, wilds: WildSpots): GrowthGround | undefined {
  if (!wilds.map) return undefined
  const hasEmptySite = wilds.map.pieces.some((piece) => isEmptySite(piece, doc))
  if (isLayoutEmpty(doc.layout) && !hasEmptySite) return undefined
  const map = withLayout(wilds.map, doc.layout)
  const ground = growthGroundOf(map, (piece) => isEmptySite(piece, doc))
  ground.fence = doc.layout.fence ?? []
  const second = doc.layout.secondGarden
  if (second) {
    const size = second.size ?? GARDEN_START
    const { u0, u1, v0, v1 } = fenceLines(second, size)
    for (let v = v0; v < v1; v++) for (let u = u0; u < u1; u++) ground.close(u, v)
    for (const cell of fenceCellsOf(second, size)) ground.take(cell.u, cell.v)
  }
  for (const piece of map.pieces)
    if (piece.piece === 'bica_quebrada') {
      const isSecond = piece.id === SECOND_BICA_ID
      const job = doc.builds[0]?.what
      const level =
        typeof job === 'object' && job.repair === 'bica' && (job.garden === 'second') === isSecond
          ? job.level
          : isSecond
            ? second?.bica
            : doc.repairs.bica
      for (const cell of cellsOfPiece(bicaAtLevel(map, piece, level))) ground.take(cell.u, cell.v)
    }
  return ground
}

/** Grows one thing of a rule, or nothing (the cap is full, no free grass is left). Returns its doc key. */
function growOne(
  doc: PlayerDoc,
  wilds: WildSpots,
  grass: FreeGrass,
  standing: Standing[],
  rule: WildGrowthRule,
  random: () => number,
): number | null {
  const kin = standing.filter((thing) => thing.frame === rule.frame || thing.frame === rule.bigFrame)
  if (kin.length >= rule.cap) return null
  const bigCount = kin.filter((thing) => thing.frame === rule.bigFrame).length
  const big = rule.bigFrame !== null && bigCount < rule.bigCap && random() < rule.bigOdds
  const frame = big ? rule.bigFrame! : rule.frame
  const template = wilds.templateOf(frame)
  if (!template) return null
  const covers = [...grass.covers, ...standing.flatMap((thing) => (thing.cover ? [thing.cover] : []))]
  const box = GROWING_BOXES[frame]
  const spots = grass.spotsFor(
    template,
    (foot) =>
      distanceToKin(foot, kin) >= rule.spacing &&
      // Never where a tall piece in front hides it (critic 2026-12-16): it could be neither seen nor tapped.
      (!box || !covers.some((cover) => isHiddenBehind(cover, foot.u + CELL_MIDDLE, foot.v + CELL_MIDDLE, box))),
  )
  if (spots.length === 0) return null
  let best = spots[0]!
  let bestDistance = -1
  for (let i = 0; i < GROWTH_CANDIDATES; i++) {
    const spot = spots[Math.min(spots.length - 1, Math.floor(random() * spots.length))]!
    const distance = distanceToKin(spot.foot, kin)
    if (distance > bestDistance) {
      best = spot
      bestDistance = distance
    }
  }
  const id = doc.wildGrowth.nextId++
  const at = { u: best.foot.u + CELL_MIDDLE, v: best.foot.v + CELL_MIDDLE }
  doc.wilds[id] = { stage: frame, hits: 0, regrowAt: null, at }
  grass.takeAll(best.cells)
  const solid = template.footprint.length > 0
  standing.push({ id, frame, stage: frame, foot: best.foot, cells: best.cells, solid, cover: null })
  return id
}

/** A thing grows with its foot in the middle of its cell. */
const CELL_MIDDLE = 0.5

/** Cells (Chebyshev) from a cell to the foot of the nearest of these; infinite with none. */
function distanceToKin(cell: Cell, kin: readonly Standing[]): number {
  let nearest = Infinity
  for (const thing of kin) {
    nearest = Math.min(nearest, Math.max(Math.abs(thing.foot.u - cell.u), Math.abs(thing.foot.v - cell.v)))
  }
  return nearest
}

/** Every wild thing standing now (the map's that stayed and the ones that grew), with the cells it takes. */
function standingWilds(ctx: FarmContext, wilds: WildSpots): Standing[] {
  const { doc, ground, now } = ctx
  const standing: Standing[] = []
  for (const mapSpot of wilds.all()) {
    const spot = placedSpot(doc, mapSpot)
    const stage = wildNow(doc, ground, spot, now).stage
    if (stage === null) continue
    const template = wilds.templateOf(isFallenTree(stage) ? stage! : mapSpot.frame)
    const piece = template && pieceAt({ ...template, id: spot.id }, { u: spot.position.x, v: spot.position.y })
    standing.push(standingOf(spot, piece, stage))
  }
  for (const spot of grownSpots(doc, now)) {
    // Reserve the ripe footprint even while the canopy is small.
    const tree = treeForFrame(spot.frame)
    const mature = tree ? { ...spot, frame: tree.tree } : spot
    standing.push(standingOf(spot, grownPiece(wilds, mature), spot.frame))
  }
  return standing
}

/** A wild thing standing with `stage` showing (a felled tree's stump hides nothing). */
function standingOf(spot: WildSpot, piece: MapPiece | undefined, stage: string): Standing {
  const foot = cellOf(spot.position.x, spot.position.y)
  const cover = coverOf(stage, spot.position.x, spot.position.y)
  return {
    id: spot.id,
    frame: spot.frame,
    stage,
    foot,
    cells: piece ? cellsOfPiece(piece) : [foot],
    solid: piece !== undefined && piece.footprint.length > 0,
    cover,
  }
}

/** A spot where a thing may grow: its foot's cell and every cell it would take. */
export interface GrowthSpot {
  foot: Cell
  cells: Cell[]
}

/**
 * Free grass (#147, #209): a cell whose ground and 8 neighbours are all grass (no path, tilled soil or water), with
 * nothing standing on it or beside it (a piece's footprint, a wild thing, a farmer), outside the gate's clear area and
 * the field the fenced garden grows in.
 */
export class FreeGrass {
  private readonly taken: Uint8Array
  /**
   * Which cells are free grass, worked out once: a draw scans the map for every thing that grows, and the ground does
   * not change during it. Taking a cell only ever takes it and its neighbours out.
   */
  private readonly free: Uint8Array

  /** The map's tall pieces that stay put (house, well), which hide what grows behind them. */
  readonly covers: readonly Cover[]

  constructor(
    readonly map: GrowthGround,
    private readonly ground: Ground,
    farmers: readonly WildPlace[],
  ) {
    this.taken = new Uint8Array(map.width * map.height)
    this.covers = map.covers
    for (const farmer of farmers) this.takeAll([cellOf(farmer.u, farmer.v)])
    this.free = new Uint8Array(map.width * map.height)
    for (let v = 0; v < map.height; v++) {
      for (let u = 0; u < map.width; u++) this.free[v * map.width + u] = this.worksOutFree(u, v) ? 1 : 0
    }
  }

  takeAll(cells: readonly Cell[]): void {
    for (const { u, v } of cells) {
      if (!this.map.contains(u, v)) continue
      this.taken[v * this.map.width + u] = 1
      // A cell beside something taken is not free either (see isFree); `free` is unset until the constructor fills it.
      if (!this.free) continue
      for (let dv = -1; dv <= 1; dv++) {
        for (let du = -1; du <= 1; du++)
          if (this.map.contains(u + du, v + dv)) this.free[(v + dv) * this.map.width + u + du] = 0
      }
    }
  }

  /** Takes only these cells: the grass beside them stays free. */
  takeOnly(cells: readonly Cell[]): void {
    for (const { u, v } of cells) if (this.map.contains(u, v)) this.free[v * this.map.width + u] = 0
  }

  /** Whether a cell is free grass. */
  isFree(u: number, v: number): boolean {
    return this.map.contains(u, v) && this.free[v * this.map.width + u] === 1
  }

  /** Whether one thing may take all these cells: free grass with no fence through it. */
  fits(cells: readonly Cell[]): boolean {
    return cells.every((cell) => this.isFree(cell.u, cell.v)) && !this.map.fence.some((run) => splitsCells(run, cells))
  }

  /** Whether a cell is free grass, from the ground and what stands: closed cells, non-grass and taken cells nearby. */
  private worksOutFree(u: number, v: number): boolean {
    if (this.map.isClosed(u, v)) return false
    for (let dv = -1; dv <= 1; dv++) {
      for (let du = -1; du <= 1; du++) {
        const nu = u + du
        const nv = v + dv
        if (this.ground.terrainOf(nu, nv) !== GROUND_TERRAIN.grass) return false
        if (this.map.isTaken(nu, nv) || this.taken[nv * this.map.width + nu] === 1) return false
      }
    }
    return true
  }

  /**
   * Every spot a piece shaped like `template` may grow on, its foot in the middle of the cell, scanning the map row by
   * row: the foot passes `keep` and all the cells it would take are free grass. `keep` runs first, as it is cheaper
   * than laying the footprint (a draw for a week away scans the map once per thing that grows).
   */
  spotsFor(template: MapPiece, keep: (foot: Cell) => boolean): GrowthSpot[] {
    const spots: GrowthSpot[] = []
    for (let v = 0; v < this.map.height; v++) {
      for (let u = 0; u < this.map.width; u++) {
        const foot = { u, v }
        if (!this.isFree(u, v) || !keep(foot)) continue
        const cells = cellsOfPiece(pieceAt(template, { u: u + CELL_MIDDLE, v: v + CELL_MIDDLE }))
        if (this.fits(cells)) spots.push({ foot, cells })
      }
    }
    return spots
  }
}
