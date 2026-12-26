import type { GameMap } from '../maps/GameMap'
import { seededRandom } from '../fishing/rhythm'
import {
  MINE_BIG_ROCK_SHARE,
  MINE_ORE,
  MINE_ORES,
  MINE_ROCK_SIZE,
  MINE_ROCKS_PER_FLOOR,
  oreOdds,
  type MineOre,
  type MineRockSize,
} from './constants'
import { MINE_ZONE, type MineZoneKind } from './mineMaps'
import type { MineRock } from './mineRocks'

/**
 * The day's rocks of a floor (#181): every mine day (05:00 Brasília) each floor draws its rocks again inside the map's
 * `rochas` zones. The draw is seeded by the mine day and the floor, so every copy of the floor, every server restart
 * and every player sees the same rocks. Each rock draws its ore from the floor's odds (Lucas 2026-12-18) and,
 * apart from it, its size (Lucas 2026-12-26).
 */

/** A cell (whole tiles) where a rock may stand: its foot is the cell's centre. */
export interface RockCell {
  u: number
  v: number
}

/** Rocks keep this far apart (tiles, foot to foot), more when one of them is big, so none covers another. */
export const MINE_ROCK_SPACING = { small: 1.5, big: 2.2 } as const

/** The cells of a floor map's rock zones, in reading order. */
export function mineRockCells(map: Pick<GameMap, 'zones'>): RockCell[] {
  return mineZoneCells(map, MINE_ZONE.rocks)
}

/** The cells of a floor map's zones of one kind (rocks or the stair), in reading order. */
export function mineZoneCells(map: Pick<GameMap, 'zones'>, kind: MineZoneKind): RockCell[] {
  const cells = new Map<string, RockCell>()
  for (const zone of map.zones) {
    if (zone.kind !== kind) continue
    const us = zone.area.map((point) => point.x)
    const vs = zone.area.map((point) => point.y)
    for (let v = Math.floor(Math.min(...vs)); v < Math.max(...vs); v++) {
      for (let u = Math.floor(Math.min(...us)); u < Math.max(...us); u++) cells.set(`${u},${v}`, { u, v })
    }
  }
  return [...cells.values()].sort((a, b) => a.v - b.v || a.u - b.u)
}

/** The seed of a floor's draw on a mine day: the same everywhere, different for every floor and day. */
export function mineDrawSeed(floor: number, day: number): number {
  return (Math.imul(day, 0x9e3779b1) ^ Math.imul(floor, 0x85ebca6b)) >>> 0
}

/** An ore drawn from the floor's odds with one roll in [0, 1). */
export function oreOfRoll(floor: number, roll: number): MineOre {
  const odds = oreOdds(floor)
  let left = roll * 100
  for (const ore of MINE_ORES) {
    left -= odds[ore]
    if (left < 0) return ore
  }
  return MINE_ORE.stone
}

/**
 * The rocks of floor `floor` on mine day `day`: up to MINE_ROCKS_PER_FLOOR, ids from 1, each on a free cell of the
 * rock zones kept MINE_ROCK_SPACING from the others (fewer only when the zones have no room left).
 */
export function drawMineRocks(floor: number, day: number, cells: readonly RockCell[]): MineRock[] {
  const random = seededRandom(mineDrawSeed(floor, day))
  const order = [...cells]
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[order[i], order[j]] = [order[j]!, order[i]!]
  }
  const rocks: MineRock[] = []
  while (rocks.length < MINE_ROCKS_PER_FLOOR) {
    const ore = oreOfRoll(floor, random())
    const size = random() < MINE_BIG_ROCK_SHARE ? MINE_ROCK_SIZE.big : MINE_ROCK_SIZE.small
    // The first cell, in the shuffled order, with room for a rock this size.
    const index = order.findIndex((cell) => hasRoom(rocks, size, cell))
    if (index < 0) break
    const [cell] = order.splice(index, 1)
    rocks.push({ id: rocks.length + 1, ore, size, x: cell!.u + 0.5, y: cell!.v + 0.5 })
  }
  return rocks
}

/** Whether a rock of this size on this cell keeps its distance from the rocks already drawn. */
function hasRoom(rocks: readonly MineRock[], size: MineRockSize, cell: RockCell): boolean {
  return rocks.every((rock) => {
    const oneIsBig = size === MINE_ROCK_SIZE.big || rock.size === MINE_ROCK_SIZE.big
    const room = oneIsBig ? MINE_ROCK_SPACING.big : MINE_ROCK_SPACING.small
    return Math.hypot(rock.x - (cell.u + 0.5), rock.y - (cell.v + 0.5)) >= room
  })
}
