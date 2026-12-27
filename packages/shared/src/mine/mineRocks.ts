import { hasEnergy, spendEnergy } from '../energy/energy'
import { addItem } from '../inventory/inventory'
import { fitsInBag } from '../inventory/bag'
import type { MineDayState, PlayerDoc } from '../player/PlayerDoc'
import { sideWorkXp } from '../progress/sideWork'
import { awardXp } from '../progress/awardXp'
import { brazilDayFrom } from '../time/brazilTime'
import {
  MINE_ENERGY_PER_HIT,
  MINE_OPEN_LEVEL,
  MINE_ORE_MIN_PICKAXE_TIER,
  MINE_REROLL_HOUR,
  hitsToBreak,
  yieldOfRock,
  type MineOre,
  type MineRockSize,
} from './constants'
import { itemOfOre } from './ores'

/** How far from a rock (tiles) a player may stand and still hit it. */
export const MINE_REACH_TILES = 1.8

/** A rock of a mine floor: what it holds and where it stands (tiles). The same for everyone on the floor. */
export interface MineRock {
  id: number
  ore: MineOre
  size: MineRockSize
  x: number
  y: number
}

export const MINE_REFUSAL = {
  /** The player's Nível has not opened the mine yet. */
  locked: 'mine-locked',
  noRock: 'no-rock',
  /** This player already broke this rock today (others may still break it). */
  broken: 'rock-broken',
  tooFar: 'too-far',
  toolTooWeak: 'tool-too-weak',
  noEnergy: 'no-energy',
  /** The Bolsa has no room for the most ore this rock gives (#410): the rock is not hit. */
  bagFull: 'bag-full',
} as const
export type MineRefusal = (typeof MINE_REFUSAL)[keyof typeof MINE_REFUSAL]

/** What one blow did, for the client's motion and sound (the doc holds the player's side of it). */
export interface MineHitResult {
  rockId: number
  ore: MineOre
  /** Whether this blow broke the rock (for this player). */
  broken: boolean
  /** Blows still needed (0 once broken). */
  hitsLeft: number
  /** What fell into the bag (empty until broken). */
  drops: { itemId: string; qty: number }[]
  xp: number
  levelsGained: number
}

/** The mine's day: a Brazil day that turns at 05:00, when the rocks are drawn again (with the village bell). */
export function mineDay(now: number): number {
  return brazilDayFrom(MINE_REROLL_HOUR, now)
}

/** The key of a rock in the player's `MineDayState.hits`: rock ids are per floor. */
export function mineRockKey(floor: number, rockId: number): string {
  return `${floor}:${rockId}`
}

/**
 * What the player's day keeps for a rock they broke. Not its blows: a better pickaxe forged the same day needs fewer,
 * and a rock only cracked before must not read as broken.
 */
export const BROKEN_ROCK_HITS = 1_000

/** Blows this player gave a rock today, BROKEN_ROCK_HITS once broken (0 for an older mine day: those rocks were drawn again). */
export function mineHitsToday(state: MineDayState, floor: number, rockId: number, now: number): number {
  if (state.day !== mineDay(now)) return 0
  return state.hits[mineRockKey(floor, rockId)] ?? 0
}

/** Whether this player broke this rock today: it shows as gravel for them until the 05:00 draw. */
export function isMineRockBroken(doc: PlayerDoc, floor: number, rock: MineRock, now: number): boolean {
  return mineHitsToday(doc.mine, floor, rock.id, now) >= BROKEN_ROCK_HITS
}

/** Blows this rock still takes from this player's pickaxe (0 once broken). */
export function mineHitsLeft(doc: PlayerDoc, floor: number, rock: MineRock, now: number): number {
  if (isMineRockBroken(doc, floor, rock, now)) return 0
  const struck = mineHitsToday(doc.mine, floor, rock.id, now)
  // Struck enough for the better pickaxe forged since: the next blow breaks it.
  return Math.max(1, hitsToBreak(rock, pickaxeTierOf(doc)) - struck)
}

function pickaxeTierOf(doc: PlayerDoc): number {
  return doc.tools.tiers.picareta ?? 0
}

/** Why a player cannot hit this rock now, or null. Whether the rock stands on the floor is the room's to know. */
export function checkMineHit(
  doc: PlayerDoc,
  floor: number,
  rock: MineRock,
  at: { x: number; y: number },
  now: number,
): MineRefusal | null {
  if (doc.progress.level < MINE_OPEN_LEVEL) return MINE_REFUSAL.locked
  if (isMineRockBroken(doc, floor, rock, now)) return MINE_REFUSAL.broken
  if (Math.hypot(at.x - rock.x, at.y - rock.y) > MINE_REACH_TILES) return MINE_REFUSAL.tooFar
  if (pickaxeTierOf(doc) < MINE_ORE_MIN_PICKAXE_TIER[rock.ore]) return MINE_REFUSAL.toolTooWeak
  if (!fitsInBag(doc, [{ itemId: itemOfOre(rock.ore), qty: yieldOfRock(rock).max }])) return MINE_REFUSAL.bagFull
  if (!hasEnergy(doc.energy, MINE_ENERGY_PER_HIT, now)) return MINE_REFUSAL.noEnergy
  return null
}

/**
 * One pickaxe blow of this player on a rock of floor `floor`. Spends their energy and gives side-work XP for it; the
 * blow that breaks the rock puts its ore in their bag (server dice: a higher roll gives less, so a roll of 1 is the
 * least). The blows count in the player's own doc: others on the floor hit and break the same rock for themselves.
 */
export function hitMineRock(
  doc: PlayerDoc,
  floor: number,
  rock: MineRock,
  at: { x: number; y: number },
  now: number,
  random: () => number,
): MineHitResult | MineRefusal {
  const refusal = checkMineHit(doc, floor, rock, at, now)
  if (refusal) return refusal
  spendEnergy(doc.energy, MINE_ENERGY_PER_HIT, now)
  const xp = sideWorkXp(doc.progress.level, MINE_ENERGY_PER_HIT)
  const levelsGained = awardXp(doc, xp, now)

  const hitsLeft = strikeMineRock(doc, floor, rock, now)
  if (hitsLeft > 0) return { rockId: rock.id, ore: rock.ore, broken: false, hitsLeft, drops: [], xp, levelsGained }
  const { min, max } = yieldOfRock(rock)
  const span = max - min + 1
  const qty = max - Math.min(span - 1, Math.floor(random() * span))
  const itemId = itemOfOre(rock.ore)
  addItem(doc.inventory, itemId, qty)
  return { rockId: rock.id, ore: rock.ore, broken: true, hitsLeft: 0, drops: [{ itemId, qty }], xp, levelsGained }
}

/**
 * Counts one blow on a rock in the player's day (a new mine day starts empty); returns the blows still needed, 0 when it
 * broke. The client mirrors its own blow with it until the server's answer brings the doc.
 */
export function strikeMineRock(doc: PlayerDoc, floor: number, rock: MineRock, now: number): number {
  const today = mineDay(now)
  if (doc.mine.day !== today) {
    doc.mine.day = today
    doc.mine.hits = {}
  }
  const hitsLeft = Math.max(0, mineHitsLeft(doc, floor, rock, now) - 1)
  const key = mineRockKey(floor, rock.id)
  doc.mine.hits[key] = hitsLeft === 0 ? BROKEN_ROCK_HITS : (doc.mine.hits[key] ?? 0) + 1
  return hitsLeft
}
