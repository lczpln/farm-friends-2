import { fitEnergyBar, hasEnergy, spendEnergy } from '../energy/energy'
import { FARM_REFUSAL, type FarmContext, type FarmRefusal } from '../farming/plots'
import { addItem } from '../inventory/inventory'
import { addCraftXp, sideWorkXp } from '../progress/crafts'
import { addFarmXp } from '../progress/level'
import type { CastLine, EpochMs, PlayerDoc } from '../player/PlayerDoc'
import { isBrazilNight } from '../time/brazilTime'
import { bitePool, HOME_SPOT_BY_BIOME, pickFish, sizeBonus, sizeCm, sizeQuality, sizeShare } from './bitePool'
import {
  CAST_ENERGY,
  CATCH_BONUS_BY_STARS,
  FIRST_CATCH_BONUS,
  fishItemId,
  fishOf,
  PESCA_XP_PER_ENERGY,
  RODS,
  spotOf,
  type Rod,
  type SpotId,
} from './catalogue'
import { MAX_FIGHT_MS, replayFight } from './rhythm'

/**
 * Fishing at the farm's own water (M6, first step: solo, bamboo rod, no bait). The server decides everything:
 * - cast: it spends the energy and rolls the whole bite (when, which fish, the fight's seed, the size) into the doc;
 * - reel: the client played the fight from that seed and sends when it hooked and every tap; the server replays the
 *   fight (rhythm.ts) and lands the fish or not.
 * The client runs the same actions only to predict; a cast's rolls come from the server's answer.
 */

/** The line flies this long before it lands, then the fish takes BITE_WAIT_MS to bite. */
export const CAST_FLIGHT_MS = 500
export const BITE_WAIT_MS: readonly [min: number, max: number] = [1500, 4500]
/** After the bite the player has this long to hook the fish with a tap (prototype, Normal). */
export const BITE_WINDOW_MS = 650
/** The pesca craft's bonus (levels.md): +3 % bite window per level. */
export const BITE_WINDOW_PER_PESCA = 0.03
/**
 * The client reports a fight when it ends on its clock; the server accepts the report this much earlier than the
 * fight could have ended on its own clock (clock sync error and network jitter), never sooner.
 */
export const REEL_EARLY_SLACK_MS = 1500
/** A line nobody reels in is gone after the longest fight could have ended (plus the slack). */
export const LINE_LASTS_MS = BITE_WAIT_MS[1] + BITE_WINDOW_MS * 2 + MAX_FIGHT_MS + REEL_EARLY_SLACK_MS
/** The fight's seed is a whole 32-bit number. */
const SEED_RANGE = 2 ** 32

export const ESCAPE = {
  /** Tapped before the bite: the fish got scared. */
  early: 'early',
  /** Did not tap in the bite window. */
  late: 'late',
  /** The fight's hook bar ran empty. */
  fought: 'fought',
  /** The line sat too long. */
  gone: 'gone',
} as const
export type Escape = (typeof ESCAPE)[keyof typeof ESCAPE]

/** What reeling in did, for the caller's motion and sound. */
export interface CatchResult {
  fishId: string
  landed: boolean
  escape?: Escape
  /** Set when landed. */
  itemId?: string
  quality?: number
  sizeCm?: number
  perfect?: boolean
  /** The first of its species in the album. */
  firstCatch?: boolean
  /** A new biggest of its species. */
  record?: boolean
  pescaXp?: number
}

/** The rod the farmer holds: the vara tool's tier (0 = bamboo). */
export function rodOfDoc(doc: PlayerDoc): Rod {
  return RODS[doc.tools.tiers.vara] ?? RODS[0]!
}

/** The farm's own fishing spot, or null when the farm has no water (campo). */
export function homeSpotOf(doc: PlayerDoc): SpotId | null {
  return HOME_SPOT_BY_BIOME[doc.farm.biome]
}

/** The window after the bite in which a tap hooks the fish, at a pesca level. */
export function biteWindowMs(pesca: number): number {
  return BITE_WINDOW_MS * (1 + BITE_WINDOW_PER_PESCA * (pesca - 1))
}

// --- Cast ---------------------------------------------------------------------------------------------------------

export function checkCast(ctx: FarmContext): FarmRefusal | null {
  const spot = homeSpotOf(ctx.doc)
  if (!spot) return FARM_REFUSAL.noWater
  const pesca = ctx.doc.crafts.pesca.level
  if (spotOf(spot).pesca > pesca) return FARM_REFUSAL.pescaTooLow
  if (bitePool(spot, rodOfDoc(ctx.doc).id, isBrazilNight(ctx.now), pesca).length === 0) return FARM_REFUSAL.noBite
  if (!hasEnergy(ctx.doc.energy, CAST_ENERGY, ctx.now)) return FARM_REFUSAL.noEnergy
  return null
}

/**
 * Casts the line: spends the energy, gives the casting XP (pesca craft and the farm's side-work share) and rolls the
 * bite. A line already in the water is pulled out (nothing caught, nothing refunded).
 */
export function castLine(ctx: FarmContext): CastLine | FarmRefusal {
  const refusal = checkCast(ctx)
  if (refusal) return refusal
  const { doc, now } = ctx
  const random = ctx.random ?? Math.random
  const spot = homeSpotOf(doc)!
  const pesca = doc.crafts.pesca.level
  spendEnergy(doc.energy, CAST_ENERGY, now)
  addCraftXp(doc.crafts.pesca, PESCA_XP_PER_ENERGY * CAST_ENERGY)
  addFarmXp(doc.progress, sideWorkXp(doc.progress.level, CAST_ENERGY))
  fitEnergyBar(doc.energy, doc.progress.level, now)

  const biteAt = now + CAST_FLIGHT_MS + Math.round(BITE_WAIT_MS[0] + random() * (BITE_WAIT_MS[1] - BITE_WAIT_MS[0]))
  const pool = bitePool(spot, rodOfDoc(doc).id, isBrazilNight(biteAt), pesca)
  const fish = pickFish(pool, random())!
  const line: CastLine = {
    spot,
    castAt: now,
    biteAt,
    fishId: fish.id,
    seed: Math.floor(random() * SEED_RANGE),
    sizeRoll: random(),
  }
  doc.fishing.cast = line
  return line
}

// --- Reel in ------------------------------------------------------------------------------------------------------

/** How the player played the bite: when they hooked (ms after the bite; negative = too early) and every tap after. */
export interface ReelPlay {
  hookMs: number
  /** Ms after the hook, in order. */
  taps: readonly number[]
}

export function checkReel(ctx: FarmContext, play: ReelPlay): FarmRefusal | null {
  const line = ctx.doc.fishing.cast
  if (!line) return FARM_REFUSAL.notFishing
  if (ctx.now > line.biteAt + LINE_LASTS_MS) return null
  if (play.hookMs < 0 || play.hookMs > biteWindowMs(ctx.doc.crafts.pesca.level)) return null
  const fish = fishOf(line.fishId)
  if (!fish) return null
  const { endMs } = replayFight(fish, line.seed, play.taps, rodOfDoc(ctx.doc).ring)
  // A fight reported before it could have ended is a forged report: refuse it, the line stays in the water.
  if (ctx.now + REEL_EARLY_SLACK_MS < line.biteAt + play.hookMs + endMs) return FARM_REFUSAL.tooSoon
  return null
}

/** Ends the line in the water: the fight is replayed from the taps and the fish lands in the bag, or gets away. */
export function reelIn(ctx: FarmContext, play: ReelPlay): CatchResult | FarmRefusal {
  const refusal = checkReel(ctx, play)
  if (refusal) return refusal
  const { doc } = ctx
  const line = doc.fishing.cast!
  doc.fishing.cast = null
  const fish = fishOf(line.fishId)
  const escaped = (escape: Escape): CatchResult => ({ fishId: line.fishId, landed: false, escape })
  if (!fish || ctx.now > line.biteAt + LINE_LASTS_MS) return escaped(ESCAPE.gone)
  if (play.hookMs < 0) return escaped(ESCAPE.early)
  const pesca = doc.crafts.pesca.level
  if (play.hookMs > biteWindowMs(pesca)) return escaped(ESCAPE.late)
  const fight = replayFight(fish, line.seed, play.taps, rodOfDoc(doc).ring)
  if (!fight.landed) return escaped(ESCAPE.fought)

  const share = sizeShare(line.sizeRoll, sizeBonus(pesca))
  const cm = sizeCm(fish, share)
  const quality = sizeQuality(share, fight.perfect)
  const itemId = fishItemId(fish)
  addItem(doc.inventory, itemId, 1, quality)

  const known = doc.fishing.album[fish.id]
  const firstCatch = known === undefined
  const record = known === undefined || cm > known.bestCm
  doc.fishing.album[fish.id] =
    known === undefined || record
      ? { caught: (known?.caught ?? 0) + 1, bestCm: cm, bestQuality: quality }
      : { ...known, caught: known.caught + 1 }
  const pescaXp = (CATCH_BONUS_BY_STARS[fish.stars] ?? 0) + (firstCatch ? FIRST_CATCH_BONUS : 0)
  addCraftXp(doc.crafts.pesca, pescaXp)
  return {
    fishId: fish.id,
    landed: true,
    itemId,
    quality,
    sizeCm: cm,
    perfect: fight.perfect,
    firstCatch,
    record,
    pescaXp,
  }
}

/** When the fish on the line bites, or null with no line in the water. */
export function biteAtOf(doc: PlayerDoc): EpochMs | null {
  return doc.fishing.cast?.biteAt ?? null
}
