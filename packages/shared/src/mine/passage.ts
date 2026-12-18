import { createDocUpgrader } from '../docs/upgradeDoc'
import { fitEnergyBar, hasEnergy, spendEnergy } from '../energy/energy'
import type { PlayerDoc } from '../player/PlayerDoc'
import { addFarmXp } from '../progress/level'
import { sideWorkXp } from '../progress/sideWork'
import { seededRandom } from '../fishing/rhythm'
import { MINE_FLOORS, MINE_OPEN_LEVEL, PASSAGE_ROCK } from './constants'
import { MINE_REACH_TILES, MINE_REFUSAL, mineDay } from './mineRocks'
import { mineDrawSeed, type RockCell } from './rockDraw'

/**
 * The passage rock (#183, docs/design/mine.md): each floor but the last has one cracked rock, the only rock that is
 * the same for everyone. Its blows are summed over every player on the floor (every copy of it), 1 energy each, and
 * PASSAGE_ROCK.hits of them open the stair down for the whole floor until the 05:00 draw. It gives no ore. Its spot
 * is drawn each mine day inside the map's `escada` zones, which never share a cell with a rock zone, so the stair
 * never opens under an ore rock.
 */

/** The world doc key of the mine everyone shares (GameStore world docs, saved in `world_docs`). */
export const MINE_DOC_KEY = 'mina'
export const MINE_DOC_VERSION = 1

/** One floor's passage rock on one mine day: the blows everyone gave it. */
export interface PassageDay {
  day: number
  hits: number
}

/** What the whole mine shares: each floor's passage rock blows today, by floor. */
export interface MineDoc {
  v: typeof MINE_DOC_VERSION
  passages: Record<string, PassageDay>
}

export function emptyMineDoc(): MineDoc {
  return { v: MINE_DOC_VERSION, passages: {} }
}

/** Reads a stored mine doc of any known version. */
export const upgradeMineDoc = createDocUpgrader<MineDoc>({
  kind: 'mine doc',
  currentVersion: MINE_DOC_VERSION,
  migrations: {},
})

export const PASSAGE_REFUSAL = {
  /** This floor has no passage rock (the deepest). */
  none: 'no-passage',
  /** It is already broken today: the stair is open. */
  open: 'passage-open',
  /** The stair is still shut under the rock. */
  closed: 'passage-closed',
} as const
export type PassageRefusal = (typeof PASSAGE_REFUSAL)[keyof typeof PASSAGE_REFUSAL]

/** Why a blow or a step down is refused: the passage's own reasons or the mine's (locked, too far, no energy). */
export type PassageCheck =
  PassageRefusal | typeof MINE_REFUSAL.locked | typeof MINE_REFUSAL.tooFar | typeof MINE_REFUSAL.noEnergy

/** What one blow on the passage rock did. */
export interface PassageHitResult {
  /** Blows everyone gave it today, this one included. */
  hits: number
  /** Blows still needed (0 once open). */
  hitsLeft: number
  /** Whether this blow broke it and opened the stair. */
  opened: boolean
  xp: number
  levelsGained: number
}

/** Where a floor's passage rock stands (tiles, the foot); the open stair is in the same place. */
export interface PassageSpot {
  x: number
  y: number
}

/** Whether a floor has a passage rock: every floor but the deepest leads further down. */
export function hasPassageRock(floor: number): boolean {
  return Number.isInteger(floor) && floor >= 1 && floor < MINE_FLOORS
}

/** Keeps the passage's draw apart from the rocks' (the same floor and day). */
const PASSAGE_SEED_SALT = 0x5a55a6e

/**
 * The spot of floor `floor`'s passage rock on mine day `day`: one cell of the stair zones (`escada`), drawn with a
 * dice seeded by the day and the floor, so every copy, restart and player sees it in the same place. Null on the
 * deepest floor or a map with no stair zone.
 */
export function drawPassageSpot(floor: number, day: number, stairCells: readonly RockCell[]): PassageSpot | null {
  if (!hasPassageRock(floor) || stairCells.length === 0) return null
  const random = seededRandom((mineDrawSeed(floor, day) ^ PASSAGE_SEED_SALT) >>> 0)
  const cell = stairCells[Math.floor(random() * stairCells.length)]!
  return { x: cell.u + 0.5, y: cell.v + 0.5 }
}

/** Blows everyone gave floor `floor`'s passage rock this mine day (0 for an older day's: the rock was drawn again). */
export function passageHitsToday(mine: MineDoc, floor: number, now: number): number {
  const passage = mine.passages[String(floor)]
  return passage && passage.day === mineDay(now) ? passage.hits : 0
}

/** Whether floor `floor`'s stair is open this mine day. */
export function isPassageOpen(mine: MineDoc, floor: number, now: number): boolean {
  return hasPassageRock(floor) && passageHitsToday(mine, floor, now) >= PASSAGE_ROCK.hits
}

/** Why this player cannot hit the passage rock now, or null. Any pickaxe breaks it. */
export function checkPassageHit(
  doc: PlayerDoc,
  mine: MineDoc,
  floor: number,
  spot: PassageSpot,
  at: PassageSpot,
  now: number,
): PassageCheck | null {
  if (doc.progress.level < MINE_OPEN_LEVEL) return MINE_REFUSAL.locked
  if (!hasPassageRock(floor)) return PASSAGE_REFUSAL.none
  if (isPassageOpen(mine, floor, now)) return PASSAGE_REFUSAL.open
  if (Math.hypot(at.x - spot.x, at.y - spot.y) > MINE_REACH_TILES) return MINE_REFUSAL.tooFar
  if (!hasEnergy(doc.energy, PASSAGE_ROCK.energyPerHit, now)) return MINE_REFUSAL.noEnergy
  return null
}

/**
 * One pickaxe blow of this player on floor `floor`'s passage rock: their energy and side-work XP, and one blow more on
 * the floor's count in the shared mine doc. The blow that reaches PASSAGE_ROCK.hits opens the stair for everyone.
 */
export function hitPassageRock(
  doc: PlayerDoc,
  mine: MineDoc,
  floor: number,
  spot: PassageSpot,
  at: PassageSpot,
  now: number,
): PassageHitResult | PassageCheck {
  const refusal = checkPassageHit(doc, mine, floor, spot, at, now)
  if (refusal) return refusal
  spendEnergy(doc.energy, PASSAGE_ROCK.energyPerHit, now)
  const xp = sideWorkXp(doc.progress.level, PASSAGE_ROCK.energyPerHit)
  const levelsGained = addFarmXp(doc.progress, xp)
  fitEnergyBar(doc.energy, doc.progress.level, now)
  const hits = passageHitsToday(mine, floor, now) + 1
  mine.passages[String(floor)] = { day: mineDay(now), hits }
  const hitsLeft = Math.max(0, PASSAGE_ROCK.hits - hits)
  return { hits, hitsLeft, opened: hitsLeft === 0, xp, levelsGained }
}

/** Why this player cannot go down floor `floor`'s stair now, or null: it must be open and they must stand by it. */
export function checkDescend(
  mine: MineDoc,
  floor: number,
  spot: PassageSpot,
  at: PassageSpot,
  now: number,
): PassageCheck | null {
  if (!hasPassageRock(floor)) return PASSAGE_REFUSAL.none
  if (!isPassageOpen(mine, floor, now)) return PASSAGE_REFUSAL.closed
  if (Math.hypot(at.x - spot.x, at.y - spot.y) > MINE_REACH_TILES) return MINE_REFUSAL.tooFar
  return null
}
