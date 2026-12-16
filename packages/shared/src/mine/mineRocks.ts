import { fitEnergyBar, hasEnergy, spendEnergy } from '../energy/energy'
import { addItem } from '../inventory/inventory'
import type { PlayerDoc } from '../player/PlayerDoc'
import { sideWorkXp } from '../progress/crafts'
import { addFarmXp } from '../progress/level'
import {
  MINE_ENERGY_PER_HIT,
  MINE_HITS,
  MINE_OPEN_LEVEL,
  MINE_ORE_MIN_PICKAXE_TIER,
  MINE_ROCK_SIZE,
  MINE_YIELD,
  type MineOre,
} from './constants'
import { itemOfOre } from './ores'

/** How far from a rock (tiles) a player may stand and still hit it. */
export const MINE_REACH_TILES = 1.8

/** A rock of a mine floor: what it holds and where it stands (tiles). */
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
  tooFar: 'too-far',
  toolTooWeak: 'tool-too-weak',
  noEnergy: 'no-energy',
} as const
export type MineRefusal = (typeof MINE_REFUSAL)[keyof typeof MINE_REFUSAL]

/** What one blow did, for the client's motion and sound (the doc holds the player's side of it). */
export interface MineHitResult {
  rockId: number
  ore: MineOre
  /** Whether this blow broke the rock. */
  broken: boolean
  /** Blows still needed (0 once broken). */
  hitsLeft: number
  /** What fell into the bag (empty until broken). */
  drops: { itemId: string; qty: number }[]
  xp: number
  levelsGained: number
}

/** Blows a rock takes to break: small rocks 2, big rocks 4. */
export function hitsToBreak(ore: MineOre): number {
  return MINE_HITS[MINE_ROCK_SIZE[ore]]
}

/** Why a player cannot hit this rock now, or null. `hitsSoFar` and the rock's existence are the room's to know. */
export function checkMineHit(
  doc: PlayerDoc,
  rock: MineRock,
  at: { x: number; y: number },
  now: number,
): MineRefusal | null {
  if (doc.progress.level < MINE_OPEN_LEVEL) return MINE_REFUSAL.locked
  if (Math.hypot(at.x - rock.x, at.y - rock.y) > MINE_REACH_TILES) return MINE_REFUSAL.tooFar
  if ((doc.tools.tiers.picareta ?? 0) < MINE_ORE_MIN_PICKAXE_TIER[rock.ore]) return MINE_REFUSAL.toolTooWeak
  if (!hasEnergy(doc.energy, MINE_ENERGY_PER_HIT, now)) return MINE_REFUSAL.noEnergy
  return null
}

/**
 * One pickaxe blow on a rock. Spends the player's energy and gives side-work XP for it; the blow that breaks the rock
 * puts the ore in the bag (server dice: a higher roll gives less, so a roll of 1 is the least).
 * `hitsSoFar` is what the floor already took on this rock, from everyone.
 */
export function hitMineRock(
  doc: PlayerDoc,
  rock: MineRock,
  hitsSoFar: number,
  at: { x: number; y: number },
  now: number,
  random: () => number,
): MineHitResult | MineRefusal {
  const refusal = checkMineHit(doc, rock, at, now)
  if (refusal) return refusal
  spendEnergy(doc.energy, MINE_ENERGY_PER_HIT, now)
  const xp = sideWorkXp(doc.progress.level, MINE_ENERGY_PER_HIT)
  const levelsGained = addFarmXp(doc.progress, xp)
  fitEnergyBar(doc.energy, doc.progress.level, now)

  const hitsLeft = hitsToBreak(rock.ore) - (hitsSoFar + 1)
  if (hitsLeft > 0) return { rockId: rock.id, ore: rock.ore, broken: false, hitsLeft, drops: [], xp, levelsGained }
  const { min, max } = MINE_YIELD[rock.ore]
  const span = max - min + 1
  const qty = max - Math.min(span - 1, Math.floor(random() * span))
  const itemId = itemOfOre(rock.ore)
  addItem(doc.inventory, itemId, qty)
  return { rockId: rock.id, ore: rock.ore, broken: true, hitsLeft: 0, drops: [{ itemId, qty }], xp, levelsGained }
}
