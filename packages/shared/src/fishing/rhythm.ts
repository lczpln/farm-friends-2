import { FIGHT_KIND, rodOf, rodRank, type Fish, type Rod } from './catalogue'

/**
 * The fishing fight, minigame C "Ritmo" (Lucas, 2026-12-07; docs/design/fishing-balance.md "Minigame: rhythm"): a ring
 * closes toward a circle, tap when it touches. One hook bar starts by the fish's difficulty, drains outside feints, rises on
 * a good tap and drops on a miss, a late beat or a tapped feint. Full: landed. Empty: the fish gets away.
 *
 * The fight is a pure function of the fish, a seed and the tap times, so the server replays exactly what the player
 * played: the client runs it live from the seed the server rolled and sends its taps; the server runs it again and
 * decides. Only + - * / and comparisons are used (no Math.sin or pow), so every JS engine gets the same result.
 * Numbers are the prototype's first guess (docs/design/prototypes/pesca.html), tuned in play tests.
 */

/** Tempo changes: chance per beat by difficulty (index = difficulty), spread per difficulty point, and the bounds of the tempo factor. */
export const TEMPO_CHANGE_ODDS_BY_STARS: readonly number[] = [0, 0, 0.15, 0.25, 0.35, 0.45]
export const TEMPO_SPREAD_PER_STAR = 0.12
export const TEMPO_MIN = 0.55
export const TEMPO_MAX = 1.5
/** A tempo change this big shows as a cue on the ring (sound, colour). */
export const TEMPO_CUE_STEP = 0.08
/** nibble: now and then a quick double beat. */
export const NIBBLE_DOUBLE_ODDS = 0.3
export const NIBBLE_DOUBLE_BEAT = 0.45
/** strike: now and then a pause, then a fast ring. */
export const STRIKE_ODDS = 0.3
export const STRIKE_PAUSE_MS: readonly [min: number, max: number] = [800, 1400]
export const STRIKE_BEAT = 0.55
/** Red rings test restraint. Jump fish specialise in them, other fish ease them in from difficulty two. */
export const FEINT_ODDS_BY_STARS: readonly number[] = [0, 0, 0.05, 0.07, 0.09, 0.1]
export const FEINT_MIN_CLOSE_MS = 750
export const JUMP_FEINT_ODDS = 0.25
/** vanish: the ring fades out from this ring size on, in this share of beats. */
export const VANISH_ODDS = 0.4
export const VANISH_FROM_RING = 0.55
/** heavy: the tempo swells and eases slowly, by up to this share, over this many beats. */
export const HEAVY_DRIFT = 0.15
export const HEAVY_SWELL_BEATS = 12

/** The hook bar (0-1): start and drain per second by difficulty (index = difficulty). */
export const HOOK_START_BY_STARS: readonly number[] = [0, 0.5, 0.45, 0.35, 0.3, 0.3]
export const HOOK_DRAIN_PER_S_BY_STARS: readonly number[] = [0, 0.02, 0.03, 0.045, 0.055, 0.055]
/** Feints and pauses only while the bar is this full (Lucas, 2026-12-07): no beat the player cannot win when low. */
export const FEINT_MIN_HOOK = 0.5
/** A good tap adds this share of a perfect tap; a miss, a late beat or a tapped feint takes HOOK_MISS. */
export const HOOK_GOOD_SHARE = 0.6
export const HOOK_MISS = 0.1
/** The ring's size when a tap scores best, and how far from it (in ring size) a tap is perfect or good. */
export const RING_TARGET = 0.3
export const HIT_PERFECT = 0.05
export const HIT_GOOD = 0.12
/** A fight that drags on this long is lost (a player tapping just enough to never end it). */
export const MAX_FIGHT_MS = 120_000

// Multipliers over the base difficulty. Use the same two-rank penalty for post-beta fish above it.
const MISMATCH = [
  { start: 1, drain: 1 },
  { start: 0.8, drain: 2.8 },
  { start: 0.7, drain: 3.1 },
] as const
const MS_PER_S = 1000
// Absorb round-off at rule thresholds, far below even one millisecond of drain.
const HOOK_EPSILON = 1e-12

function clampHook(value: number): number {
  if (value <= HOOK_EPSILON) return 0
  if (value >= 1 - HOOK_EPSILON) return 1
  return Math.abs(value - FEINT_MIN_HOOK) <= HOOK_EPSILON ? FEINT_MIN_HOOK : value
}

export const FIGHT_STATE = { fighting: 'fighting', landed: 'landed', lost: 'lost' } as const
export type FightState = (typeof FIGHT_STATE)[keyof typeof FIGHT_STATE]

export const TAP_RESULT = {
  perfect: 'perfect',
  good: 'good',
  miss: 'miss',
  feint: 'feint',
  /** Not scored: during a pause, a second tap on one beat, or after the fight ended. */
  ignored: 'ignored',
} as const
export type TapResult = (typeof TAP_RESULT)[keyof typeof TAP_RESULT]

/** One ring: it waits `gapMs` (a strike's pause), then closes from size 1 to 0 in `closeMs`. */
export interface Beat {
  index: number
  startMs: number
  gapMs: number
  closeMs: number
  /** A feint: tapping it costs, letting it pass is free. */
  feint: boolean
  /** The ring fades out from VANISH_FROM_RING on (tap from memory). */
  vanish: boolean
  /** The beat changed suddenly (tempo, double beat, pause): a hint for sound and colour. */
  cue: boolean
}

/** The fight's own dice: mulberry32, so a seed gives the same rolls everywhere. */
export function seededRandom(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** A triangle wave in [-1, 1] with period 1 (the heavy fish's slow swell without Math.sin). */
function triangle(x: number): number {
  const phase = x - Math.floor(x)
  return phase < 0.5 ? 4 * phase - 1 : 3 - 4 * phase
}

/**
 * A fight in progress. Time is milliseconds since the fish was hooked. `advanceTo` runs the clock (drain, beats that
 * pass untapped); `tap` scores a tap. Both only move forward in time.
 */
export class RhythmFight {
  state: FightState = FIGHT_STATE.fighting
  /** The hook bar, 0-1. */
  hook: number
  private scored = 0
  private missed = 0

  get clean(): boolean {
    return this.missed === 0
  }

  get care(): number {
    return this.scored / Math.max(1, this.scored + this.missed)
  }

  readonly hits: number
  readonly ranksAbove: number
  /** When the fight ended, or undefined while it goes on. */
  endMs: number | undefined
  beat: Beat
  private nowMs = 0
  private drainStartMs = 0
  private drainStartHook: number | undefined
  private tapped = false
  private tempo = 1
  private readonly random: () => number
  private readonly startHook: number
  private readonly drainPerMs: number

  /** Match the species' own fight by default when testing a fish in isolation. */
  constructor(
    private readonly fish: Fish,
    seed: number,
    private readonly rod: Rod = rodOf(fish.rod),
  ) {
    this.random = seededRandom(seed)
    const gap = rodRank(fish.rod) - rodRank(rod.id)
    this.ranksAbove = Math.max(0, gap)
    this.hits = Math.max(3, fish.fight.hits + gap)
    const penalty = MISMATCH[Math.min(this.ranksAbove, MISMATCH.length - 1)]!
    this.startHook = HOOK_START_BY_STARS[fish.difficulty]! * penalty.start
    this.hook = this.startHook
    this.drainPerMs = (HOOK_DRAIN_PER_S_BY_STARS[fish.difficulty]! * penalty.drain) / MS_PER_S
    this.beat = this.nextBeat(0, 0)
  }

  get timeMs(): number {
    return this.nowMs
  }

  /** The current ring's size at a time (1 open - 0 closed), or null during its pause. */
  ringAt(timeMs: number): number | null {
    const closingFrom = this.beat.startMs + this.beat.gapMs
    if (timeMs < closingFrom) return null
    return Math.max(0, 1 - (timeMs - closingFrom) / this.beat.closeMs)
  }

  /** What a perfect tap adds: fills the rest of the bar in the fish's hits, plus one beat's drain. */
  get perfectGain(): number {
    return (1 - this.startHook) / this.hits + this.drainPerMs * this.fish.fight.beatS * MS_PER_S
  }

  /** Runs the clock to `timeMs`: the bar drains and rings that close untapped count as late. */
  advanceTo(timeMs: number): void {
    const until = Math.min(timeMs, MAX_FIGHT_MS)
    while (this.state === FIGHT_STATE.fighting && this.nowMs < until) {
      const beatEnd = this.beat.startMs + this.beat.gapMs + this.beat.closeMs
      const next = Math.min(beatEnd, until)
      if (!this.drain(next)) return
      if (next < beatEnd) break
      if (!this.tapped && !this.beat.feint) {
        this.missed++
        if (!this.changeHook(-HOOK_MISS, next)) return
      }
      this.drainStartHook = undefined
      this.beat = this.nextBeat(this.beat.index + 1, beatEnd)
    }
    if (this.state === FIGHT_STATE.fighting && this.nowMs >= MAX_FIGHT_MS) this.end(FIGHT_STATE.lost, MAX_FIGHT_MS)
  }

  /** Scores a tap at `timeMs` (after running the clock to it). */
  tap(timeMs: number): TapResult {
    this.advanceTo(timeMs)
    if (this.state !== FIGHT_STATE.fighting || this.tapped) return TAP_RESULT.ignored
    const ring = this.ringAt(timeMs)
    if (ring === null) return TAP_RESULT.ignored
    this.tapped = true
    if (this.beat.feint) {
      this.missed++
      this.changeHook(-HOOK_MISS, timeMs)
      return TAP_RESULT.feint
    }
    const off = Math.abs(ring - RING_TARGET) / this.rod.ring
    if (off < HIT_PERFECT) {
      this.scored++
      this.changeHook(this.perfectGain, timeMs)
      return TAP_RESULT.perfect
    }
    if (off < HIT_GOOD) {
      this.scored++
      this.changeHook(this.perfectGain * HOOK_GOOD_SHARE, timeMs)
      return TAP_RESULT.good
    }
    this.missed++
    this.changeHook(-HOOK_MISS, timeMs)
    return TAP_RESULT.miss
  }

  /** Drains the bar up to `timeMs`; false when it ran empty on the way (the fish got away then). */
  private drain(timeMs: number): boolean {
    // Frames only sample the drain. Subtracting from each frame's rounded bar can change
    // the result of a tap or the next beat's dice compared with the server's replay.
    if (!this.beat.feint) {
      if (this.drainStartHook === undefined) {
        this.drainStartMs = this.nowMs
        this.drainStartHook = this.hook
      }
      this.hook = clampHook(this.drainStartHook - this.drainPerMs * (timeMs - this.drainStartMs))
      if (this.hook === 0) {
        this.end(FIGHT_STATE.lost, this.drainStartMs + this.drainStartHook / this.drainPerMs)
        return false
      }
    }
    this.nowMs = timeMs
    return true
  }

  /** Moves the bar; false when that ended the fight. */
  private changeHook(delta: number, timeMs: number): boolean {
    this.drainStartHook = undefined
    this.hook = clampHook(this.hook + delta)
    if (this.hook >= 1) this.end(FIGHT_STATE.landed, timeMs)
    else if (this.hook <= 0) this.end(FIGHT_STATE.lost, timeMs)
    return this.state === FIGHT_STATE.fighting
  }

  private end(state: FightState, timeMs: number): void {
    this.state = state
    this.endMs = timeMs
    this.nowMs = timeMs
    if (state === FIGHT_STATE.lost) this.hook = 0
  }

  /** Rolls the next ring. The order of rolls is part of the rule: changing it changes every replay. */
  private nextBeat(index: number, startMs: number): Beat {
    const { kind, difficulty, fight } = this.fish
    this.tapped = false
    const fair = this.hook >= FEINT_MIN_HOOK
    let cue = false
    if (this.random() < (TEMPO_CHANGE_ODDS_BY_STARS[difficulty] ?? 0)) {
      const spread = TEMPO_SPREAD_PER_STAR * difficulty
      const next = Math.max(TEMPO_MIN, Math.min(TEMPO_MAX, 1 + (this.random() * 2 - 1) * spread))
      cue = Math.abs(next - this.tempo) > TEMPO_CUE_STEP
      this.tempo = next
    }
    let beat = fight.beatS * this.tempo
    if (kind === FIGHT_KIND.heavy) beat *= 1 + HEAVY_DRIFT * triangle(index / HEAVY_SWELL_BEATS)
    const double = kind === FIGHT_KIND.nibble && this.random() < NIBBLE_DOUBLE_ODDS
    if (double) {
      beat *= NIBBLE_DOUBLE_BEAT
      cue = true
    }
    let gapMs = 0
    if (fair && kind === FIGHT_KIND.strike && this.random() < STRIKE_ODDS) {
      gapMs = Math.round(STRIKE_PAUSE_MS[0] + this.random() * (STRIKE_PAUSE_MS[1] - STRIKE_PAUSE_MS[0]))
      beat *= STRIKE_BEAT
      cue = true
    }
    const vanish = kind === FIGHT_KIND.vanish && this.random() < VANISH_ODDS
    const closeMs = Math.round(beat * MS_PER_S)
    const odds = kind === FIGHT_KIND.jump ? JUMP_FEINT_ODDS : (FEINT_ODDS_BY_STARS[difficulty] ?? 0)
    // Give every red ring a normal lead-in and keep it clear of the fish's other tricks.
    const feint =
      fair &&
      index > 0 &&
      !this.beat.feint &&
      !double &&
      !gapMs &&
      !vanish &&
      closeMs >= FEINT_MIN_CLOSE_MS &&
      odds > 0 &&
      this.random() < odds
    return { index, startMs, gapMs, closeMs, feint, vanish, cue }
  }
}

/** The result of a whole fight, replayed from its taps (the server's call). */
export interface FightResult {
  landed: boolean
  perfect: boolean
  care: number
  /** When the fight ended, ms after the hook. */
  endMs: number
}

/** Plays a fight from its taps (ms after the hook, in order) to its end. */
export function replayFight(
  fish: Fish,
  seed: number,
  taps: readonly number[],
  rod: Rod = rodOf(fish.rod),
): FightResult {
  const fight = new RhythmFight(fish, seed, rod)
  for (const t of taps) {
    if (fight.state !== FIGHT_STATE.fighting) break
    fight.tap(t)
  }
  fight.advanceTo(MAX_FIGHT_MS)
  const landed = fight.state === FIGHT_STATE.landed
  return { landed, perfect: landed && fight.clean, care: fight.care, endMs: fight.endMs ?? MAX_FIGHT_MS }
}

/** The tap times that hit every scoring ring at its target (tests, sims and the e2e "perfect player"). */
export function perfectTaps(fish: Fish, seed: number, rod: Rod = rodOf(fish.rod)): number[] {
  const fight = new RhythmFight(fish, seed, rod)
  const taps: number[] = []
  while (fight.state === FIGHT_STATE.fighting) {
    const { startMs, gapMs, closeMs, feint } = fight.beat
    const end = startMs + gapMs + closeMs
    if (feint) {
      fight.advanceTo(end)
      continue
    }
    const at = startMs + gapMs + Math.round((1 - RING_TARGET) * closeMs)
    taps.push(at)
    fight.tap(at)
    fight.advanceTo(end)
  }
  return taps
}
