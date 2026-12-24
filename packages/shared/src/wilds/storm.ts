import type { FarmContext } from '../farming/plots'
import type { SoilWeather, StormWind } from '../farming/soilWater'
import type { MapPiece } from '../maps/GameMap'
import type { WildPlace } from '../player/PlayerDoc'
import { FALLEN_TREES, fallenFootOf, type FallenTreeLook } from './fallenTrees'
import { cellsOfPiece, type Cell } from './growthGround'
import { GROWING_BOXES, isHiddenBehind } from './pieceBoxes'
import { pieceAt } from './wildCollision'
import { freeGrassNow, type FreeGrass, type Standing } from './wildGrowth'
import { isGrownWildId } from './wildIds'
import { isStormFelledTree, isTreeFrame, WILD_FRAME } from './wildSheets'
import { placedSpot, wildNow, type WildSpot, type WildSpots } from './wildSpots'

/**
 * What a storm leaves on a farm once it has passed (#305, owner 2026-12-16: things to pick up, never a loss): dry
 * twigs on the free grass, more under the trees and around the trees the player planted, and now and then one big
 * wild tree blown down, lying downwind. Planted trees never fall. The farm's tick settles every storm that passed its
 * cell in the hours it had not felt yet (the weather history, `SoilHour.stormPassed`), also when nobody was there, with
 * the server's dice.
 */
export const STORM_DROPS = {
  /** One storm in this many blows a big wild tree down, when one has room to lie. */
  treeFallOdds: 1 / 3,
  /** Twigs a storm drops on the farm's grass. */
  twigsMin: 3,
  twigsMax: 6,
  /** Odds that a twig falls near a standing tree, and how near (tiles, Chebyshev from its foot). */
  underTreeOdds: 0.6,
  underTreeTiles: 3,
  /** Each tree the player planted drops this many twigs around itself, this near. */
  plantedTwigsMin: 1,
  plantedTwigsMax: 2,
  plantedTreeTiles: 2,
  /** No more twigs fall while this many lie on the farm (the map's own included). */
  twigsCap: 12,
} as const

/** What the storms that passed left: twigs (doc keys of grown things) and the trees blown down (map piece ids). */
export interface StormOutcome {
  grown: number[]
  fell: number[]
}

/** The storms that passed in the hours a settle with `soil` lets the farm feel (none on a farm's very first settle). */
export function stormsPassed(ctx: FarmContext, soil: SoilWeather): StormWind[] {
  if (ctx.doc.soilHour === 0) return []
  return soil.hours.flatMap((hour) => (hour.stormPassed ? [hour.stormPassed] : []))
}

/** Lets every storm that passed leave its things on the farm, in order. `farmers`: where farmers stand (nothing lands on them). */
export function settleStorms(
  ctx: FarmContext,
  storms: readonly StormWind[],
  farmers: readonly WildPlace[],
): StormOutcome {
  const outcome: StormOutcome = { grown: [], fell: [] }
  if (!ctx.wilds?.growth) return outcome
  for (const wind of storms) {
    const random = ctx.random ?? Math.random
    if (random() < STORM_DROPS.treeFallOdds) {
      const fell = blowDownTree(ctx, ctx.wilds, wind, farmers)
      if (fell !== null) outcome.fell.push(fell)
    }
    outcome.grown.push(...dropTwigs(ctx, ctx.wilds, farmers))
  }
  return outcome
}

/** A way a big tree could lie: the cells under it all free grass. */
interface Fall {
  spot: WildSpot
  look: FallenTreeLook
  foot: WildPlace
}

/**
 * Blows one big wild tree down (a map tree standing, never one the player planted): among those with room to lie on
 * free grass (no plot, path, water, piece or wild thing under it; ground dressing such as tufts lies under the trunk,
 * hidden on screen), one picked by the dice falls the way the wind blew most. Returns its piece id, or null when none
 * has room.
 */
function blowDownTree(
  ctx: FarmContext,
  wilds: WildSpots,
  wind: StormWind,
  farmers: readonly WildPlace[],
): number | null {
  const random = ctx.random ?? Math.random
  const falls: Fall[] = []
  for (const mapSpot of wilds.all()) {
    if (isGrownWildId(mapSpot.id)) continue
    const spot = placedSpot(ctx.doc, mapSpot)
    const stage = wildNow(ctx.doc, ctx.ground, spot, ctx.now).stage
    if (stage === null || !isStormFelledTree(stage)) continue
    const { grass } = freeGrassNow(ctx, wilds, wilds.growth!, farmers, spot.id)
    const ways = FALLEN_TREES.flatMap((look) => {
      const fall = fallOf(wilds, grass, spot, look)
      return fall ? [fall] : []
    })
    const best = mostDownwind(ways, wind)
    if (best) falls.push(best)
  }
  if (falls.length === 0) return null
  const fall = falls[Math.min(falls.length - 1, Math.floor(random() * falls.length))]!
  ctx.doc.wilds[fall.spot.id] = { stage: fall.look.frame, hits: 0, regrowAt: null, at: fall.foot }
  return fall.spot.id
}

/** The tree lying this way from its root, when every cell under it is free grass. */
function fallOf(wilds: WildSpots, grass: FreeGrass, spot: WildSpot, look: FallenTreeLook): Fall | null {
  const template = wilds.templateOf(look.frame)
  if (!template) return null
  const foot = fallenFootOf(look, { u: spot.position.x, v: spot.position.y })
  const cells = cellsOfPiece(pieceAt(template, foot))
  const fits = cells.every((cell) => grass.isFree(cell.u, cell.v))
  return fits ? { spot, look, foot } : null
}

/** Of the ways a tree can lie, the one most along the wind (the first on a calm). */
function mostDownwind(ways: readonly Fall[], wind: StormWind): Fall | null {
  let best: Fall | null = null
  let bestAlong = -Infinity
  for (const way of ways) {
    const along = way.look.fall.u * wind.windU + way.look.fall.v * wind.windV
    if (along > bestAlong) {
      best = way
      bestAlong = along
    }
  }
  return best
}

/** A twig lies in the middle of its cell. */
const CELL_MIDDLE = 0.5

/**
 * Drops a storm's twigs on the free grass (the existing hand-picked `gravetos`): a few on the farm, more of them near
 * the standing trees, and a couple around each tree the player planted, while fewer than the cap lie about.
 */
function dropTwigs(ctx: FarmContext, wilds: WildSpots, farmers: readonly WildPlace[]): number[] {
  const random = ctx.random ?? Math.random
  const { grass, standing } = freeGrassNow(ctx, wilds, wilds.growth!, farmers)
  let room = STORM_DROPS.twigsCap - standing.filter((thing) => thing.stage === WILD_FRAME.twigs).length
  const trees = standing.filter((thing) => isTreeFrame(thing.stage))
  const dropped: number[] = []
  const drop = (near: readonly Standing[], tiles: number): void => {
    if (room <= 0) return
    const id = dropTwig(ctx, wilds, grass, standing, near, tiles)
    if (id === null) return
    dropped.push(id)
    room -= 1
  }
  const twigs = rollBetween(random, STORM_DROPS.twigsMin, STORM_DROPS.twigsMax)
  for (let i = 0; i < twigs; i++) {
    const underTree = random() < STORM_DROPS.underTreeOdds
    drop(underTree ? trees : [], STORM_DROPS.underTreeTiles)
  }
  for (const tree of trees) {
    if (!isGrownWildId(tree.id)) continue
    const around = rollBetween(random, STORM_DROPS.plantedTwigsMin, STORM_DROPS.plantedTwigsMax)
    for (let i = 0; i < around; i++) drop([tree], STORM_DROPS.plantedTreeTiles)
  }
  return dropped
}

/**
 * One twig on free grass where it can be seen, within `tiles` of one of `near` (anywhere when that finds no room or
 * `near` is empty). Returns its doc key, or null when no grass is free.
 */
function dropTwig(
  ctx: FarmContext,
  wilds: WildSpots,
  grass: FreeGrass,
  standing: Standing[],
  near: readonly Standing[],
  tiles: number,
): number | null {
  const random = ctx.random ?? Math.random
  const template: MapPiece = wilds.templateOf(WILD_FRAME.twigs) ?? {
    id: 0,
    piece: WILD_FRAME.twigs,
    position: { x: 0, y: 0 },
    footprint: [],
  }
  const box = GROWING_BOXES[WILD_FRAME.twigs]!
  const covers = [...grass.covers, ...standing.flatMap((thing) => (thing.cover ? [thing.cover] : []))]
  const seen = (foot: Cell): boolean =>
    !covers.some((cover) => isHiddenBehind(cover, foot.u + CELL_MIDDLE, foot.v + CELL_MIDDLE, box))
  const isNear = (foot: Cell): boolean =>
    near.some((tree) => Math.max(Math.abs(tree.foot.u - foot.u), Math.abs(tree.foot.v - foot.v)) <= tiles)
  let spots = near.length > 0 ? grass.spotsFor(template, (foot) => isNear(foot) && seen(foot)) : []
  if (spots.length === 0) spots = grass.spotsFor(template, seen)
  if (spots.length === 0) return null
  const spot = spots[Math.min(spots.length - 1, Math.floor(random() * spots.length))]!
  const id = ctx.doc.wildGrowth.nextId++
  const at = { u: spot.foot.u + CELL_MIDDLE, v: spot.foot.v + CELL_MIDDLE }
  ctx.doc.wilds[id] = { stage: WILD_FRAME.twigs, hits: 0, regrowAt: null, at }
  grass.takeAll(spot.cells)
  standing.push({
    id,
    frame: WILD_FRAME.twigs,
    stage: WILD_FRAME.twigs,
    foot: spot.foot,
    cells: spot.cells,
    solid: false,
    cover: null,
  })
  return id
}

/** A whole number from `min` to `max`, both included. */
function rollBetween(random: () => number, min: number, max: number): number {
  return min + Math.min(max - min, Math.floor(random() * (max - min + 1)))
}
