import { JAR_CREATURE, JAR_FLIGHT, JAR_PERCHES, PORCH_JAR, RING_SITTER } from '../constants/porchJar'

/**
 * Where the porch jar's butterflies and fireflies rest and how they fly (#206): from the jar, round the farmer, home to
 * the Nível ring. Pure numbers, free of Phaser, so tests can read them.
 */

export interface Spot {
  x: number
  y: number
}

const FULL_TURN = Math.PI * 2
/** Spreads what sets them apart evenly, so neighbours never move together. */
const GOLDEN_STEP = 0.618
/** The golden angle: those hovering round the jar never line up. */
const HOVER_ANGLE = 2.4
/** One flutters to the sides this fast on its way up (ms per radian). */
const FLUTTER_MS = 120

const clamp = (share: number): number => Math.min(1, Math.max(0, share))
const smooth = (t: number): number => t * t * (3 - 2 * t)
const mix = (from: number, to: number, share: number): number => from + (to - from) * share

/** What sets one of them apart from the others. */
export interface Manner {
  /** 0..1, where it is in every beat, blink and round. */
  phase: number
  /** How wide it flies round the farmer (1 is the round as drawn), and how far under the others (art px). */
  wide: number
  low: number
}

export function mannerOf(i: number): Manner {
  const { wide, low } = JAR_FLIGHT.apart
  // Five widths and seven heights, taken out of order.
  return { phase: (i * GOLDEN_STEP) % 1, wide: 1 + (((i * 7) % 5) - 2) * wide, low: (((i * 5) % 7) - 3) * low }
}

/** A place on or round the jar, from its foot. */
export interface Perch extends Spot {
  /** In the air round the jar rather than on something. */
  hovers: boolean
  /** Out of sight until it leaves. */
  hidden: boolean
}

/** Where the `i`-th of them rests by day or by night. */
export function perchOf(i: number, night: boolean): Perch {
  const { mouth, hover } = JAR_PERCHES
  if (!night && i >= PORCH_JAR.outside) {
    return { x: ((i % 3) - 1) * mouth.apart, y: mouth.y, hovers: false, hidden: true }
  }
  const spot = JAR_PERCHES[night ? 'night' : 'day'][i]
  if (spot) return { x: spot.x, y: spot.y, hovers: false, hidden: false }
  const angle = i * HOVER_ANGLE
  return {
    x: Math.sin(angle) * (hover.x + (i % 4) * hover.xStep),
    y: hover.middle + Math.cos(angle) * (hover.y + (i % 3) * hover.yStep),
    hovers: true,
    hidden: false,
  }
}

/** How far one has drifted from its perch: those round the jar wander, fireflies in the glass barely, others sit. */
export function driftOf(now: number, { hovers }: Perch, night: boolean, { phase }: Manner): Spot {
  if (!hovers && !night) return { x: 0, y: 0 }
  const { x, y, everyMs } = hovers ? JAR_CREATURE.hover : JAR_CREATURE.float
  return { x: Math.sin(now / everyMs.x + phase * 9) * x, y: Math.cos(now / everyMs.y + phase * 13) * y }
}

/** How a flock of this many leaves and flies. */
export interface Flock {
  count: number
  /** One or two: straight to the ring, without a round of the farmer. */
  brief: boolean
  /** Between one leaving and the next (ms). */
  everyMs: number
  /** How much wider than drawn its round is. */
  swell: number
}

export function flockOf(count: number): Flock {
  const { leave, swell, brief } = JAR_FLIGHT
  return {
    count,
    brief: count <= brief.upTo,
    everyMs: Math.min(leave.most, Math.max(leave.least, leave.all / count)),
    swell: Math.min(swell.most, Math.max(1, Math.sqrt(count / swell.of))),
  }
}

/** When the `i`-th of the flock leaves, after the jar opened (ms). */
export function leavesAt(flock: Flock, i: number): number {
  return JAR_FLIGHT.stirMs + i * flock.everyMs
}

/** When it turns home, after it left. */
function turnsHomeAt({ brief }: Flock): number {
  return brief ? JAR_FLIGHT.riseMs : JAR_FLIGHT.joinMs + JAR_FLIGHT.round.ms
}

/** How far it is on its way home to the ring `age` ms after it left: 0 still over the ground, 1 there. */
export function homeShare(age: number, flock: Flock): number {
  return clamp((age - turnsHomeAt(flock)) / (flock.brief ? JAR_FLIGHT.brief.homeMs : JAR_FLIGHT.homeMs))
}

/** The last one lands this long after the jar opened (ms). */
export function lastLandsAt(flock: Flock): number {
  const home = flock.brief ? JAR_FLIGHT.brief.homeMs : JAR_FLIGHT.homeMs
  return leavesAt(flock, flock.count - 1) + turnsHomeAt(flock) + home
}

/** When the farmer hops: the first few have just closed round them (undefined for a flock that flies no round). */
export function hopsAt(flock: Flock): number | undefined {
  if (flock.brief) return undefined
  const { stirMs, joinMs, hopAtJoined, hopWaitsFor } = JAR_FLIGHT
  return stirMs + joinMs * hopAtJoined + flock.everyMs * Math.min(flock.count - 1, hopWaitsFor)
}

/** Where one is over the ground, how far it has joined the round (0..1) and whether it passes before the farmer. */
export interface RoundPoint extends Spot {
  joined: number
  before: boolean
}

/**
 * `age` ms after it left `from`: up out of the mouth, then once round the farmer's middle (`feet` are theirs now, so the
 * flock keeps up with someone walking). One that comes in from outside the view does not rise.
 */
export function roundPoint(
  age: number,
  { from, rises }: { from: Spot; rises: boolean },
  feet: Spot,
  manner: Manner,
  flock: Flock,
): RoundPoint {
  const { rise, riseMs, flutter, joinAfterMs, joinMs, joinDip, round, apart } = JAR_FLIGHT
  const risen = rises ? rise * Math.sin((clamp(age / riseMs) * Math.PI) / 2) : 0
  const x = from.x + Math.sin(age / FLUTTER_MS + manner.phase * 6) * flutter
  const y = from.y - risen
  if (flock.brief) return { x, y, joined: 0, before: true }
  const angle = round.fromAngle + manner.phase * apart.angle + (age / round.turnMs) * FULL_TURN
  const wide = manner.wide * flock.swell
  const joined = smooth(clamp((age - joinAfterMs) / joinMs))
  return {
    x: mix(x, feet.x + Math.cos(angle) * round.x * wide, joined),
    y:
      mix(y, feet.y - round.above + manner.low * flock.swell + Math.sin(angle) * round.y * wide, joined) -
      Math.sin(joined * Math.PI) * joinDip,
    joined,
    before: Math.sin(angle) >= 0,
  }
}

/**
 * On the screen, `share` (0..1) of the way home from where the round has it now to the ring, and its size there: the
 * world's own at `zoom` as it leaves the ground, the HUD's as it lands.
 */
export function homePoint(share: number, from: Spot, ring: Spot, manner: Manner, zoom = 1): Spot & { scale: number } {
  const { homeSpeedUp, homeLift, shrink, apart } = JAR_FLIGHT
  const way = share ** homeSpeedUp
  const lift = Math.sin(share * Math.PI) * (homeLift + manner.low * apart.lift)
  return {
    x: mix(from.x, ring.x, way),
    y: mix(from.y, ring.y, way) - lift,
    scale: mix(zoom, 1, way) * mix(1, shrink.to, clamp((share - shrink.fromShare) / (1 - shrink.fromShare))),
  }
}

/** Where one sits beside the ring round `centre` whose lime ends at `rested` of the turn (0..1). */
export function ringSeat(rested: number, centre: Spot): Spot {
  const { reach, margin, besideBar } = RING_SITTER
  const degrees = rested * 360
  const clear = degrees > besideBar.from && degrees < besideBar.to ? besideBar.to : degrees
  const angle = (clear / 360) * FULL_TURN
  return {
    x: Math.max(margin, centre.x + Math.sin(angle) * reach),
    y: Math.max(margin, centre.y - Math.cos(angle) * reach),
  }
}

/** `share` (0..1) of its way off the screen from its `seat`, once the bonus is over. */
export function farewellPoint(share: number, seat: Spot): Spot {
  const { sway, swayTurns, away, dip, climb } = RING_SITTER.farewell
  return {
    x: seat.x + Math.sin(share * swayTurns) * sway + share * away,
    y: seat.y + Math.sin(share * Math.PI) * dip - share * share * climb,
  }
}

/** How the one that brings a harvest's bonus flies (BONUS_BRINGER). */
interface BringerLook {
  round: { turn: number; wide: number; lift: number }
  sits: Spot
  bob: { px: number; everyMs: number }
}

/**
 * The one that brings what the bonus adds, `age` ms after it came out of the plant at `from`: it swings round to the
 * label's `corner`, touches it at `touchMs`, then sits there bobbing for as long as the label lasts.
 */
export function bringerPoint(age: number, touchMs: number, from: Spot, corner: Spot, look: BringerLook): Spot {
  const come = clamp(age / touchMs)
  const near = smooth(come)
  const swing = Math.sin((1 - near) * look.round.turn) * look.round.wide * (1 - come)
  const bob = come < 1 ? 0 : Math.sin(age / look.bob.everyMs) * look.bob.px
  return {
    x: mix(from.x, corner.x + look.sits.x, near) + swing,
    y: mix(from.y, corner.y + look.sits.y, near) - Math.sin(come * Math.PI) * look.round.lift + bob,
  }
}

/** The box of the world in view. */
export interface View {
  left: number
  right: number
  top: number
  bottom: number
}

/** Where the `i`-th comes in when `at` (the jar) is out of view: past the edge it is behind. Undefined in view. */
export function comesInAt(i: number, at: Spot, view: View): Spot | undefined {
  if (at.x >= view.left && at.x <= view.right && at.y >= view.top && at.y <= view.bottom) return undefined
  const { past, scatter } = JAR_FLIGHT.offScreen
  return {
    x: Math.min(view.right + past, Math.max(view.left - past, at.x)) + Math.sin(i * HOVER_ANGLE) * scatter.x,
    y: Math.min(view.bottom + past, Math.max(view.top - past, at.y)) + Math.cos(i * HOVER_ANGLE) * scatter.y,
  }
}

/**
 * The note of the `landed`-th landing (1 is the first), or undefined for a silent one: a flock with more than `notes`
 * comes down in as many groups, and the climb always ends on the last note, as the last of them lands.
 */
export function landingNote(landed: number, count: number, notes: readonly number[]): number | undefined {
  const sounding = Math.min(count, notes.length)
  const heard = Math.floor((landed * sounding) / count)
  if (heard === Math.floor(((landed - 1) * sounding) / count)) return undefined
  return notes[notes.length - sounding + heard - 1]
}

/** Which of its three wing pictures a resting butterfly shows at `ms`: open, closing and opening once in a while. */
export function restingWing(
  ms: number,
  phase: number,
  cycle: { least: number; spread: number },
  beat: readonly { until: number; wing: number }[],
): number {
  const share = (ms / (cycle.least + phase * cycle.spread) + phase) % 1
  return beat.find(({ until }) => share < until)?.wing ?? 0
}
