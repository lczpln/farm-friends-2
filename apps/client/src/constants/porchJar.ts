import { SOUND } from './audio'
import type { LightKind } from './lighting'
import { FLOAT_LABEL } from './ui'

/**
 * The jar on the farmhouse porch (#206): a butterfly by day or a firefly by night for every hour away from the game. As
 * the owner comes home they all leave it, fly round the farmer and land on the Nível ring, which then shows how far the
 * double XP goes. Sizes are art px, times are ms.
 */
export const PORCH_JAR = {
  frame: 'pote',
  nightFrame: 'pote_noite',
  shadowFrame: 'pote_sombra',
  /** Its foot from the house's: on the deck beside the steps, against the plain boards. */
  at: { x: -62, y: 37 },
  /** Drawn this far over the house: its shadow, the jar, its night glass and those resting on it, a step each. */
  overHouse: 0.002,
  /** By day they leave it this far over the porch, in front of whatever stands by it. */
  leaveOver: 61,
  /** The top of its flowers and its lowest edge, from its foot. */
  top: -46,
  bottom: 4,
  /** More than this many outside by day hides the door and the window (critic): the rest come out of its mouth. */
  outside: 12,
  /** They leave once the yard is quiet for this long: the map just came in, a sheet or Danilo's note just closed. */
  quietMs: 600,
} as const

/** Where they rest, from the jar's foot. */
export const JAR_PERCHES = {
  /** By day on the flowers, the glass and the deck... */
  day: [
    { x: 5, y: -44 },
    { x: -14, y: -37 },
    { x: 15, y: -38 },
    { x: 9, y: -20 },
    { x: -4, y: -6 },
    { x: -19, y: 1 },
    { x: 19, y: 3 },
    { x: -7, y: -41 },
    { x: -10, y: -22 },
    { x: 12, y: -10 },
  ],
  /** ...by night inside the glass, among the stems. */
  night: [
    { x: -1, y: -11 },
    { x: 5, y: -15 },
    { x: -6, y: -15 },
    { x: 2, y: -7 },
    { x: -4, y: -19 },
    { x: 6, y: -9 },
    { x: -7, y: -9 },
    { x: 3, y: -19 },
    { x: 0, y: -15 },
    { x: -3, y: -13 },
    { x: 7, y: -13 },
    { x: -5, y: -6 },
    { x: 4, y: -11 },
    { x: 0, y: -21 },
  ],
  /** Past those they hover round the flowers, each a step further out. */
  hover: { middle: -40, x: 26, xStep: 7, y: 17, yStep: 6 },
  /** Those with no room outside come out of the mouth, side by side. */
  mouth: { y: -26, apart: 4 },
} as const

/** How one of them looks and moves, wherever it is. */
export const JAR_CREATURE = {
  /** The butterfly's wings open, half closed and closed: on the wing, and smaller at rest. */
  flying: ['borboleta_voo-aberta', 'borboleta_voo-meia', 'borboleta_voo-fechada'],
  resting: ['borboleta_pouso-aberta', 'borboleta_pouso-meia', 'borboleta_pouso-fechada'],
  /** One beat of the wings runs through these, a frame each `beatMs` (slower while it only stirs or hovers). */
  beat: [0, 1, 2, 1],
  beatMs: 62,
  stirBeatMs: 85,
  /** At rest its wings close and open again once in a while: up to these shares of each cycle, then they stay open. */
  restMs: { least: 2300, spread: 1500 },
  restBeat: [
    { until: 0.07, wing: 1 },
    { until: 0.17, wing: 2 },
    { until: 0.24, wing: 1 },
  ],
  /** The firefly: its heart's colour, and its light at rest, coming and going. */
  heartColour: 0xd6f36a,
  glow: { blinkMs: 2100, blinkSpread: 900, litShare: 0.7, fadeMs: 380, dimmest: 0.3 },
  /** Its light by the hour: already this strong at dusk, before the night's lights come up. */
  duskLight: 0.35,
  /** The halo round its heart, and what is left of it behind the glass. */
  halo: 0.8,
  haloInGlass: 0.16,
  /** Those round the jar drift this far and at this pace (ms per radian), and those in the glass barely. */
  hover: { x: 9, y: 6, everyMs: { x: 620, y: 480 } },
  float: { x: 1.6, y: 1.4, everyMs: { x: 900, y: 760 } },
  /** A butterfly bobs with its wings as it flies. */
  bob: { px: 1.6, everyMs: 45 },
} as const

/** The way from the jar to the ring. */
export const JAR_FLIGHT = {
  /** The jar rocks first, everyone in it stirring... */
  stirMs: 460,
  rock: { px: 1.6, everyMs: 34 },
  /** ...then they leave one after another: the whole flock in about `all`, never closer nor further apart than these. */
  leave: { all: 1000, least: 40, most: 110 },
  /** Up out of the mouth, fluttering a little to the sides... */
  rise: 30,
  riseMs: 420,
  flutter: 3,
  /** ...to join the round of the farmer, dipping on the way... */
  joinAfterMs: 90,
  joinMs: 820,
  joinDip: 16,
  /** ...once round him, this wide and this high over his feet... */
  round: { x: 47, y: 21, above: 26, fromAngle: -2.4, turnMs: 1050, ms: 560 },
  /** ...a bigger flock in a wider round (25 in the round of nine read as a ball)... */
  swell: { of: 9, most: 1.45 },
  /** ...and home to the ring, gathering speed, each on an arc of its own, shrinking into it at the end. */
  homeMs: 620,
  homeSpeedUp: 1.9,
  homeLift: 12,
  shrink: { fromShare: 0.86, to: 0.5 },
  /** What sets one apart: how much wider and lower it flies, where it joins the round, how high its way home arcs. */
  apart: { wide: 0.12, low: 2.2, angle: 0.3, lift: 1.5 },
  /** One or two go straight to the ring: a round of the farmer would be too much for them. */
  brief: { upTo: 2, homeMs: 820 },
  /** The farmer hops as they reach him: this long after the first ones joined the round. */
  hop: { height: 9, upMs: 170, downMs: 150 },
  hopAtJoined: 0.8,
  hopWaitsFor: 3,
  /** The fireflies' light lies this far under the middle of the flock. */
  lightBelow: 10,
  /** With the porch out of view they come in from this far past the edge it is behind, loosely together. */
  offScreen: { past: 12, scatter: { x: 16, y: 14 } },
} as const

/** The dust they leave behind: small specks that fall and fade, as many for a big flock as for a small one. */
export const JAR_DUST = {
  specks: 64,
  lifeMs: 520,
  /** One flying alone leaves a speck this often. */
  everyMs: { day: 70, night: 46 },
  colour: { day: 0xcdf04a, night: 0xb8dc4c },
  /** Falls this fast and drifts this much (art px a second). */
  fall: 27,
  drift: 15,
  /** Under the butterfly's body. */
  below: 6,
} as const

/**
 * The landings climb in XP's own sparkle, a note each (semitones, D major pentatonic) up to the last one; a flock with
 * more than these comes down in groups. The climb ends on the same note however many land.
 */
export const JAR_LANDING = {
  notes: [-14, -12, -10, -7, -5, -2, 0, 2, 5],
  gain: { few: 0.75, many: 0.55, manyFrom: 9 },
  /** The ring's lime grows this long at each landing, at least. */
  growMs: 90,
} as const

/** The one that sits by the ring at the lime's end while the bonus lasts, so the eye finds how far it goes. */
export const RING_SITTER = {
  /** From the medal's middle, outside the ring; never closer to the screen's edge than `margin`. */
  reach: 34,
  margin: 8,
  /** Below this share of the level the lime is too short to see. */
  leastLime: 0.01,
  /** The energy bar starts here (shares of the turn, clockwise from the top): it sits just under it instead. */
  besideBar: { from: 0.16, to: 0.34 },
  /** A firefly's steady light. */
  light: 0.75,
  /** It beats its wings for this long as another one lands. */
  stirMs: 260,
  /** The bonus is over: it flies off over the top of the screen. */
  farewell: { ms: 1500, sway: 26, swayTurns: 5, away: 90, dip: 34, climb: 120 },
} as const

/** The one that comes out of a harvested plant, touches its "+XP" and brings what the bonus adds ("x2"). */
export const BONUS_BRINGER = {
  /** From under the label it comes round to its corner... */
  from: 30,
  round: { turn: 2.6, wide: 34, lift: 16 },
  /** ...sits there, bobbing, and goes home with it. */
  sits: { x: 7, y: -15 },
  bob: { px: 1.2, everyMs: 120 },
} as const

/** Draw order on the screen, over UI_DEPTH. */
export const JAR_LAYER = {
  dust: 14,
  flock: 15,
  bringer: FLOAT_LABEL.layer + 1,
  /** The first jar's paper: over the HUD, under the menu. */
  told: 39,
} as const

/** The fireflies' light on the porch, by how many rest in the jar, and under the flock as it flies. */
export const JAR_LIGHTS: readonly { from: number; kind: LightKind }[] = [
  { from: 16, kind: 'jarFull' },
  { from: 6, kind: 'jarSome' },
  { from: 1, kind: 'jarFew' },
]
export const FLOCK_LIGHT: LightKind = 'jarFlock'

/** What the jar says: the first time it opens, and on a tap. */
export const JAR_TEXT = {
  told: { name: 'Colher dá XP em dobro', line: 'até acabar o verde do anel' },
  bonus: { name: 'Só a colheita dá XP em dobro', left: (xp: string) => `Restam ${xp} XP de bônus` },
  empty: {
    day: { name: 'Uma borboleta por hora\ndormindo ou fora do jogo', line: 'Elas dobram o XP da colheita' },
    night: { name: 'Um vaga-lume por hora\ndormindo ou fora do jogo', line: 'Eles dobram o XP da colheita' },
  },
} as const

/** A tap's paper is nearly as wide as a phone: it keeps this far inside the screen's edge (critic). */
export const JAR_NOTE = { screenMargin: 14 } as const

/** The first jar's paper hangs from the medal once the last one landed, for as long as it takes to read. */
export const JAR_TOLD = { afterMs: 220, holdMs: 4200, below: 24 } as const

/** A sound of the jar: which, at what pitch (semitones), how loud and how long after its moment (ms). */
export interface JarSound {
  id: string
  pitch: number
  gain: number
  afterMs: number
}

/**
 * Stand-ins until its own sounds are made (wings, a shimmer, a finger on the glass): the wind chime for the fireflies
 * and the glass, the quill's strokes slowed down for the wings, the paper's seal.
 */
const chime = (variant: 1 | 2 | 3, pitch: number, gain: number): JarSound[] => [
  { id: `${SOUND.windChime}_${variant}`, pitch, gain, afterMs: 0 },
]
/** Wingbeats: the quill's stroke up and its stroke down, in turns. */
const wings = (pitches: readonly number[], gain: number, everyMs = 0): JarSound[] =>
  pitches.map((pitch, i) => ({ id: `${SOUND.quill}_${(i % 2) + 1}`, pitch, gain, afterMs: i * everyMs }))

export const JAR_SOUND = {
  opens: chime(1, 12, 0.3),
  stirs: { night: chime(2, 5, 0.5), day: wings([-9, -7, -5, -3], 0.7, 95) },
  /** As they reach the farmer, so the flight never goes quiet. */
  round: { night: chime(3, 9, 0.32), day: wings([-7, -5, -3, -7, -5, -3], 0.4, 120) },
  /** Under the last landing: it rings on a little. */
  lastLands: chime(1, 0, 0.35),
  tapped: chime(1, 7, 0.4),
  farewell: { night: chime(1, 9, 0.35), day: wings([-6], 0.45) },
  told: [{ id: SOUND.repairSeal, pitch: 2, gain: 0.6, afterMs: 0 }],
} as const satisfies Record<string, readonly JarSound[] | Record<'day' | 'night', readonly JarSound[]>>
