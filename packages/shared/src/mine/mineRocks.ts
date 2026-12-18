import { fitEnergyBar, hasEnergy, spendEnergy } from '../energy/energy'
import { addItem } from '../inventory/inventory'
import { fitsInBag } from '../inventory/bag'
import type { MineDayState, PlayerDoc } from '../player/PlayerDoc'
import { sideWorkXp } from '../progress/sideWork'
import { addFarmXp } from '../progress/level'
import { brazilDayFrom } from '../time/brazilTime'
import {
  MINE_ENERGY_PER_HIT,
  MINE_HITS,
  MINE_OPEN_LEVEL,
  MINE_ORE_MIN_PICKAXE_TIER,
  MINE_REROLL_HOUR,
  MINE_ROCK_SIZE,
  MINE_YIELD,
  type MineOre,
} from './constants'
import { itemOfOre } from './ores'

/** How far from a rock (tiles) a player may stand and still hit it. */
export const MINE_REACH_TILES = 1.8

/** A rock of a mine floor: what it holds and where it stands (tiles). The same for everyone on the floor. */
export interface MineRock {
  id: number
  ore: MineOre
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

/** Blows a rock takes to break: small rocks 2, big rocks 4. */
export function hitsToBreak(ore: MineOre): number {
  return MINE_HITS[MINE_ROCK_SIZE[ore]]
}

/** Blows this player gave a rock today (0 for a hit of an older mine day: those rocks were drawn again). */
export function mineHitsToday(state: MineDayState, floor: number, rockId: number, now: number): number {
  if (state.day !== mineDay(now)) return 0
  return state.hits[mineRockKey(floor, rockId)] ?? 0
}

/** Whether this player broke this rock today: it shows as gravel for them until the 05:00 draw. */
export function isMineRockBroken(doc: PlayerDoc, floor: number, rock: MineRock, now: number): boolean {
  return mineHitsToday(doc.mine, floor, rock.id, now) >= hitsToBreak(rock.ore)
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
  if ((doc.tools.tiers.picareta ?? 0) < MINE_ORE_MIN_PICKAXE_TIER[rock.ore]) return MINE_REFUSAL.toolTooWeak
  if (!fitsInBag(doc, [{ itemId: itemOfOre(rock.ore), qty: MINE_YIELD[rock.ore].max }])) return MINE_REFUSAL.bagFull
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
  const levelsGained = addFarmXp(doc.progress, xp)
  fitEnergyBar(doc.energy, doc.progress.level, now)

  const hits = addMineHit(doc.mine, floor, rock.id, now)
  const hitsLeft = hitsToBreak(rock.ore) - hits
  if (hitsLeft > 0) return { rockId: rock.id, ore: rock.ore, broken: false, hitsLeft, drops: [], xp, levelsGained }
  const { min, max } = MINE_YIELD[rock.ore]
  const span = max - min + 1
  const qty = max - Math.min(span - 1, Math.floor(random() * span))
  const itemId = itemOfOre(rock.ore)
  addItem(doc.inventory, itemId, qty)
  return { rockId: rock.id, ore: rock.ore, broken: true, hitsLeft: 0, drops: [{ itemId, qty }], xp, levelsGained }
}

/**
 * Adds one blow on a rock to the player's day (a new mine day starts empty); returns the blows so far today. The client
 * mirrors its own blow with it until the server's answer brings the doc.
 */
export function addMineHit(state: MineDayState, floor: number, rockId: number, now: number): number {
  const today = mineDay(now)
  if (state.day !== today) {
    state.day = today
    state.hits = {}
  }
  const key = mineRockKey(floor, rockId)
  const hits = (state.hits[key] ?? 0) + 1
  state.hits[key] = hits
  return hits
}
