import { rollQuality } from '../quality/harvestQuality'
import { hasEnergy, spendEnergy } from '../energy/energy'
import { FARM_REFUSAL, type FarmContext, type FarmRefusal } from '../farming/plots'
import { addItem, countOf, removeItem } from '../inventory/inventory'
import { fitsInBag, hasFreeBagSlot } from '../inventory/bag'
import { sideWorkXp } from '../progress/sideWork'
import { awardXp } from '../progress/awardXp'
import type { CastLine, EpochMs, PlayerDoc } from '../player/PlayerDoc'
import { isBrazilNight } from '../time/brazilTime'
import { usesBait, bitePool, HOME_SPOT_BY_BIOME, pickFish, sizeCm, sizeShare } from './bitePool'
import {
  AVAILABLE_BAITS,
  baitItemId,
  NO_BAIT,
  CAST_ENERGY,
  CATCH_BONUS_BY_DIFFICULTY,
  FIRST_CATCH_ENERGY,
  fishItemId,
  fishOf,
  RODS,
  spotOf,
  type Fish,
  type Rod,
  type SpotId,
} from './catalogue'
import { drawCatchPrize, takesPrize } from './catchPrizes'
import { MAX_FIGHT_MS, replayFight } from './rhythm'

/**
 * Fishing with the equipped rod and optional bait, at home or visiting a friend. The server decides everything:
 * - cast: it spends the energy and rolls the whole bite (when, which fish, the fight's seed, the size) into the doc;
 * - reel: the client played the fight from that seed and sends when it hooked and every tap; the server replays the
 *   fight (rhythm.ts) and lands the fish or not.
 * The client runs the same actions only to predict; a cast's rolls come from the server's answer.
 */

/** The line flies this long before it lands, then the fish takes BITE_WAIT_MS to bite. */
export const CAST_FLIGHT_MS = 500
export const BITE_WAIT_MS: readonly [min: number, max: number] = [1500, 4500]
/** While it rains over the water the fish bite a little more (#305): the wait for a bite is this share of the dry one. */
export const RAIN_BITE_WAIT_SHARE = 0.8
/** A worm shortens the wait, without changing species or stars. */
export const WORM_WAIT_SHARE = 0.8
/** After the bite the player has this long to hook the fish with a tap (prototype, Normal), the same at every Nível. */
export const BITE_WINDOW_MS = 650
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
  /** Landed, but the Bolsa filled while the line was out (#410): let go with a splash, nothing else happens. */
  bagFull: 'bag-full',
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
  /** What came with it (`CATCH_PRIZES`), already in the Bolsa. */
  prize?: string
  /** Farm XP the landed fish gave on top of its cast (difficulty bonus and first catch). */
  xp?: number
  levelsGained?: number
}

/** The rod the farmer holds: the vara tool's tier (0 = bamboo). */
export function rodOfDoc(doc: PlayerDoc): Rod {
  return RODS[doc.tools.tiers.vara] ?? RODS[0]!
}

/** The farm's own fishing spot, or null outside the Rio biome. */
export function homeSpotOf(doc: PlayerDoc): SpotId | null {
  return HOME_SPOT_BY_BIOME[doc.farm.biome]
}

/**
 * The spot the farmer fishes at: a public spot they stand at (the Rio da estrada, #275), else the water of the farm
 * they stand on, which is a friend's while visiting (#405), else their own.
 */
export function fishingSpotOf(ctx: Pick<FarmContext, 'doc' | 'waterBiome' | 'spot'>): SpotId | null {
  if (ctx.spot) return ctx.spot
  return ctx.waterBiome ? HOME_SPOT_BY_BIOME[ctx.waterBiome] : homeSpotOf(ctx.doc)
}

/** The Nível a fishing spot opens at, or null when the player's Nível already reaches it. */
export function spotLockedUntil(doc: PlayerDoc, spot: SpotId): number | null {
  const level = spotOf(spot).level
  return level > doc.progress.level ? level : null
}

/** Older saves have no lesson marker. An existing line or a caught species also proves they have fished. */
const FIRST_CAST = 'ana:primeiro-arremesso'

export function needsFishingLesson(doc: PlayerDoc): boolean {
  return !doc.story.seen.includes(FIRST_CAST) && !doc.fishing.cast && Object.keys(doc.fishing.album).length === 0
}

// --- Cast ---------------------------------------------------------------------------------------------------------

export function checkCast(ctx: FarmContext, rain = false): FarmRefusal | null {
  const spot = fishingSpotOf(ctx)
  if (!spot) return FARM_REFUSAL.noWater
  if (spotLockedUntil(ctx.doc, spot) !== null) return FARM_REFUSAL.spotLocked
  if (bitePool(spot, rodOfDoc(ctx.doc).id, isBrazilNight(ctx.now), NO_BAIT, rain).length === 0)
    return FARM_REFUSAL.noBite
  // The fish and its stars are not known yet: the rod asks for a free slot (#410).
  if (!hasFreeBagSlot(ctx.doc)) return FARM_REFUSAL.bagFull
  if (!hasEnergy(ctx.doc.energy, CAST_ENERGY, ctx.now)) return FARM_REFUSAL.noEnergy
  return null
}

/**
 * Casts the line: spends the energy, gives the casting XP (the farm's side-work share) and rolls the
 * bite, sooner in the `rain` (the server reads the sky over the water). A line already in the water is pulled out
 * (nothing caught, nothing refunded).
 */
export function castLine(ctx: FarmContext, rain = false): CastLine | FarmRefusal {
  const refusal = checkCast(ctx, rain)
  if (refusal) return refusal
  const { doc, now } = ctx
  const random = ctx.random ?? Math.random
  const spot = fishingSpotOf(ctx)!
  spendEnergy(doc.energy, CAST_ENERGY, now)
  awardXp(doc, sideWorkXp(doc.progress.level, CAST_ENERGY), now)

  const bait =
    AVAILABLE_BAITS.find((b) => baitItemId(b) === doc.fishing.bait && countOf(doc.inventory, baitItemId(b)) > 0) ??
    NO_BAIT
  const wait =
    (BITE_WAIT_MS[0] + random() * (BITE_WAIT_MS[1] - BITE_WAIT_MS[0])) *
    (rain ? RAIN_BITE_WAIT_SHARE : 1) *
    (bait.id === 'minhoca' ? WORM_WAIT_SHARE : 1)
  const biteAt = now + CAST_FLIGHT_MS + Math.round(wait)
  const pool = bitePool(spot, rodOfDoc(doc).id, isBrazilNight(biteAt), bait, rain)
  const fish = pickFish(pool, random())!
  const line: CastLine = {
    spot,
    ...(usesBait(bait, pool) ? { bait: baitItemId(bait) } : {}),
    castAt: now,
    biteAt,
    fishId: fish.id,
    seed: Math.floor(random() * SEED_RANGE),
    sizeRoll: random(),
    qualityRoll: random(),
  }
  const prize = drawCatchPrize(spot, random())
  if (prize) line.prize = prize
  // Record the accepted cast on the angler's own doc, even when fishing on a friend's farm.
  if (!doc.story.seen.includes(FIRST_CAST)) doc.story.seen.push(FIRST_CAST)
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
  if (play.hookMs < 0 || play.hookMs > BITE_WINDOW_MS) return null
  const fish = fishOf(line.fishId)
  if (!fish) return null
  const { endMs } = replayFight(fish, line.seed, play.taps, rodOfDoc(ctx.doc))
  // A fight reported before it could have ended is a forged report: refuse it, the line stays in the water.
  if (ctx.now + REEL_EARLY_SLACK_MS < line.biteAt + play.hookMs + endMs) return FARM_REFUSAL.tooSoon
  return null
}

export function fishQuality(fish: Fish, level: number, care: number, roll: number, luckBonus = 0): number {
  return rollQuality({ care, levelsAbove: level - fish.refLevel, luckBonus }, () => roll)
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
  if (play.hookMs > BITE_WINDOW_MS) return escaped(ESCAPE.late)
  const fight = replayFight(fish, line.seed, play.taps, rodOfDoc(doc))
  if (!fight.landed) {
    doc.fishing.album[fish.id] ??= { caught: 0, bestCm: 0, bestQuality: 0 }
    return escaped(ESCAPE.fought)
  }

  const quality = fishQuality(fish, doc.progress.level, fight.care, line.qualityRoll ?? line.sizeRoll)
  const share = sizeShare(line.sizeRoll, quality)
  const cm = sizeCm(fish, share)
  const itemId = fishItemId(fish)
  if (!fitsInBag(doc, [{ itemId, qty: 1, quality }])) return escaped(ESCAPE.bagFull)
  if (line.bait) {
    if (!removeItem(doc.inventory, line.bait, 1)) return escaped(ESCAPE.gone)
    if (!countOf(doc.inventory, line.bait)) delete doc.fishing.bait
  }
  addItem(doc.inventory, itemId, 1, quality)
  // Never lost: with the last slot just taken by the fish, it goes over the Bolsa's limit.
  const prize = line.prize !== undefined && takesPrize(doc, line.prize) ? line.prize : undefined
  if (prize) addItem(doc.inventory, prize, 1)

  const known = doc.fishing.album[fish.id]
  const firstCatch = !known?.caught
  const record = known === undefined || cm > known.bestCm
  doc.fishing.album[fish.id] =
    known === undefined || record
      ? { caught: (known?.caught ?? 0) + 1, bestCm: cm, bestQuality: quality }
      : { ...known, caught: known.caught + 1 }
  const xp = catchXp(doc.progress.level, fish.difficulty, firstCatch)
  const levelsGained = awardXp(doc, xp, ctx.now)
  return {
    fishId: fish.id,
    landed: true,
    itemId,
    quality,
    sizeCm: cm,
    perfect: fight.perfect,
    firstCatch,
    record,
    xp,
    levelsGained,
    ...(prize && { prize }),
  }
}

/**
 * Farm XP a landed fish adds on top of its cast (#404): its difficulty's share of the cast's side XP, plus the side XP
 * of FIRST_CATCH_ENERGY for the first of its species.
 */
export function catchXp(level: number, difficulty: number, firstCatch: boolean): number {
  const bonus = sideWorkXp(level, CAST_ENERGY) * (CATCH_BONUS_BY_DIFFICULTY[difficulty] ?? 0)
  return bonus + (firstCatch ? sideWorkXp(level, FIRST_CATCH_ENERGY) : 0)
}

/** When the fish on the line bites, or null with no line in the water. */
export function biteAtOf(doc: PlayerDoc): EpochMs | null {
  return doc.fishing.cast?.biteAt ?? null
}
