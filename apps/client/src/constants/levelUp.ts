import { atDensity } from '@ff2/shared'
import { GARDEN_GATE } from './gardenGate'
import { XP_RING_COLOURS } from './hud'

/**
 * A new Nível (Lucas 2026-12-11, design A "girassol"): when the "+XP" lands in the ring, the medal leaves the HUD and
 * grows in the screen's upper middle over a dimmed world, gold sunflower rays open and turn behind it, its number
 * rolls to the new level with a burst of stars, and what the level opened pops out of it one by one; then each
 * unlock flies to where it lives (the Bolsa, the energy bar) and the medal flies home. A tap anywhere hurries it.
 */
export const LEVEL_UP = {
  title: (level: number) => `Nível ${level}!`,
  energyLabel: (amount: number) => `+${amount} energia`,
  energyIcon: 'energia',
  decorationLabel: 'Nova decoração no Tio',
  sawdustScale: 3,
  /** A fence step opened (#140): the gate's fence icon; the tag flies to the sign's bubble, or shrinks where it is. */
  plotLabel: 'Horta maior',
  plotIcon: GARDEN_GATE.icon,
  /** Over the HUD and the Bolsa (their layers stay under 40): the stand-in medal, its rays and the unlocks. */
  layer: { catcher: 60, veil: 61, farmer: 62, rays: 63, medal: 64, number: 65, unlock: 66, sparks: 67 },
  /** The world steps back so the gold stands out, but stays in view (critic r2). */
  veilAlpha: 0.45,
  veilMs: 220,
  /** The medal's middle in the stage, as a share of the screen's height: high enough that the title clears the farmer. */
  stageY: 0.28,
  /** The stand-in grows to a whole scale, so its pixels stay square. */
  medalScale: 2,
  flyInMs: 350,
  /** The number squashes flat, swaps, and springs back. */
  rollAtMs: 420,
  rollSquashMs: 90,
  rollPopMs: 280,
  /** The medal swells this much as the new number lands, and shakes. */
  rollSwell: 1.15,
  rollSwellMs: 110,
  shake: { px: atDensity(1), swings: 3, ms: 220 },
  sparks: 14,
  sparkIcon: 'estrela',
  sparkReach: atDensity(28),
  sparkMs: 1000,
  /** "Nível 5!" under the medal, in the HUD's filled face with its dark outline, at a whole scale. */
  titleScale: 2,
  titleGap: atDensity(8),
  titlePopMs: 300,
  /** Each unlock pops out of the medal down to its place in a row under the title. */
  unlockFirstMs: 800,
  unlockEveryMs: 220,
  unlockPopMs: 340,
  unlockIconScale: 2,
  /** Let the whole row settle before lifting its locks, one at a time. */
  reveal: {
    waitMs: 200,
    staggerMs: 145,
    liftMs: 190,
    lift: atDensity(10),
    lockScale: 0.9,
    rim: XP_RING_COLOURS.goldLight,
    sparkScale: 0.77,
    sparkMs: 380,
    tagMs: 130,
    reducedHoldMs: 2100,
  },
  /** Half the icon as shown: a 32 px icon at twice its size. */
  unlockIconHalf: atDensity(16),
  unlockGap: atDensity(72),
  /** Between two tags side by side, and from one row of unlocks to the next (icon and tag, #140). */
  unlockSpacing: atDensity(6),
  unlockRowStep: atDensity(50),
  unlockRowGap: atDensity(16),
  unlockMargin: atDensity(16),
  /** The tag touches the icon's foot, over its clear bottom rows (critic: a gap made it read as loose). */
  labelGap: -atDensity(3),
  /** The name's parchment tag: room round the ink. */
  tagPaddingX: atDensity(4),
  tagPaddingY: atDensity(2),
  /** The whole show holds this long after the last unlock lands, then everything goes home. */
  holdMs: 800,
  /** Unlocks fly to the Bolsa or the energy bar one after another, the medal last. */
  placeHoldMs: 400,
  placeFadeMs: 250,
  rippleY: atDensity(8),
  rippleScale: 3,
  rippleSpeed: 2,
  homeMs: 520,
  homeArc: atDensity(20),
  homeEveryMs: 120,
  /** The garden's tag leaves this much later, so it is the last to land (on the gate sign, #140). */
  gardenHomeLagMs: 120,
  homeEndScale: 0.5,
  medalHomeDelayMs: 160,
  medalHomeMs: 460,
  /** The medal squashes into its place in the HUD. */
  land: { scaleX: 1.18, scaleY: 0.84, ms: 110 },
  /** No "+XP" flew in (or it was lost): the show starts by itself this long after the server's answer. */
  fallbackMs: 1400,
  /**
   * Down in the world the farmer hops for joy, small stars flying from his feet (critic r1: the world answers); he stands
   * over the veil while the show plays, under the sunflower (Lucas 2026-12-11: the effect stays over him).
   */
  hop: { height: atDensity(8), upMs: 190, downMs: 170 },
  feetSparks: 8,
  feetSparkIcon: 'estrela-selo',
  feetSparkReach: atDensity(12),
  feetSparkMs: 800,
  /** Each unlock's note climbs the pentatonic scale (semitones over the confirm sound). */
  unlockSteps: [4, 7, 9, 12, 14, 16],
} as const

/**
 * The sunflower behind the medal (Lucas 2026-12-11: like a sunflower, with softer ray corners): rounded petals of
 * gold light in two tones, wider in the middle and rounding off at the tip, their edges dithered over a few light
 * levels instead of cut hard. Painted in art px on a grid that turns in steps (the art never rotates off its grid),
 * drawn as plain colour (not added light), so the gold holds at night too (critic r2).
 */
export const SUN_RAYS = {
  key: 'nivel-raios',
  /** Art px from the middle to the petals' tips. */
  radius: 92,
  /** Where the petals start (under the medal) and the soft glow round the medal. */
  inner: 20,
  glowRadius: 34,
  glowLight: 0.55,
  count: 12,
  /** The petals' half width at their widest (art px), and how far their edge fades (art px). */
  halfWidth: 13,
  soft: 3,
  /** How round the petal is: below 1 it stays full longer and rounds off at the tip. */
  roundness: 0.55,
  /** Light levels the dither steps through, and the brightest one's alpha. */
  levels: 4,
  maxAlpha: 0.62,
  tones: [XP_RING_COLOURS.goldLight, XP_RING_COLOURS.gold],
  /** The petals turn this far every step (radians), a step every this long. */
  turnPerStep: 0.035,
  stepMs: 90,
  openMs: 420,
  /** The petals open from this scale (whole steps are not needed: the opening is quick). */
  openFrom: 0.4,
  closeMs: 300,
} as const
