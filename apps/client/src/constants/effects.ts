import { atDensity } from '@ff2/shared'
import { SOUND } from './audio'
import { CHARACTER_CYCLE, HAND_POINT, type CharacterCycle } from './character'
import { ACTION, type ActionId } from './interaction'

/**
 * Small effects atelier exports as strips (art/effects/*.json -> efeitos/<id>.png + Aseprite sheet), played once
 * where a farm action lands. `origin` is the point of the frame that goes on the cell's middle (the effect's own
 * ground point: canvas and origin of its file).
 */
export interface EffectArt {
  key: string
  origin: readonly [number, number]
  /** Gives light of its own: drawn over the hour's light, so the night never dims it. */
  glows?: true
  /** How many play at once, where `EFFECT_POOL` is too few. */
  pool?: number
}
const effect = (id: string, canvas: [number, number], ground: [number, number]): EffectArt => ({
  key: `efeito_${id}`,
  origin: [ground[0] / canvas[0], ground[1] / canvas[1]],
})
export const EFFECT = {
  /** Enough to hide the biggest barn that can still grow. */
  constructionDust: { ...effect('poeira-obra', [52, 42], [26, 34]), pool: 20 },
  sparkle: effect('brilho', [61, 55], [30, 50]),
  dust: effect('poeira', [64, 40], [32, 30]),
  splash: effect('respingo', [48, 28], [24, 20]),
  seeds: effect('semente', [54, 36], [27, 27]),
  drop: effect('gota', [8, 10], [4, 5]),
  grain: effect('grao', [8, 8], [4, 4]),
  leaves: effect('folhas', [56, 56], [28, 40]),
  /** Wood chips off a trunk at each blow of the machado (Lucas 2026-12-10). */
  chips: effect('lascas', [56, 48], [28, 36]),
  /** The chips of the axe's last blow, thrown back past a farmer on the left (critic 2026-12-26); mirrored for one on the right. */
  strongChips: effect('lascas-fortes', [124, 92], [76, 60]),
  /** Stone chips and a spark off a rock at each blow of the picareta (Lucas 2026-12-11). */
  stoneChips: effect('lascas-pedra', [56, 48], [28, 36]),
  /** Cut blades and seed heads thrown up by the foice. */
  weedCut: effect('capim-corte', [56, 48], [28, 38]),
  /** A puff at the farmer's foot on each step on bare or tilled earth. */
  stepDust: effect('passo', [28, 16], [14, 12]),
  /** A dry leaf tumbling face to edge in place, looped; world/FallingLeaves swings it down and lays it flat. */
  leafTumble: effect('folha-solta', [12, 12], [6, 6]),
  /** A green leaf a blow shook off a tree's crown, tumbling the same way (FallingLeaves.shakeLoose). */
  leafGreen: effect('folha-verde', [12, 12], [6, 6]),
  /** A flick of blades and specks on each step on grass. */
  stepGrass: effect('passo-grama', [24, 14], [12, 11]),
  /** A small ring where a fish touched the surface, now and then in the backwater. */
  fishRing: effect('agua-peixe', [26, 14], [13, 7]),
  /** The village fountain's jets, rings and basin glints, on the chafariz piece's own frame (its pivot is the origin). */
  fountain: effect('chafariz-agua', [106, 84], [51, 57]),
  /** Two amber glints of the street lamp on the fountain's basin, shown only at night (WorldLighting). */
  fountainNight: effect('chafariz-noite', [106, 84], [51, 57]),
  /**
   * The weather (#304/#308). Not played: a raindrop's frames 1-3 are its short, medium and long look, hung from its
   * top point; a puddle's frames 0-2 are it full and drying; the rime's frame 0 covers one ground cell.
   */
  rainDrop: effect('chuva-gota', [12, 34], [5, 3]),
  rainDropWind: effect('chuva-gota-vento', [22, 34], [5, 3]),
  rainSplash: effect('chuva-respingo', [28, 18], [14, 12]),
  puddleSmall: effect('poca-p', [25, 15], [12.5, 7.5]),
  puddleMedium: effect('poca-m', [37, 21], [18.5, 10.5]),
  puddleLarge: effect('poca-g', [52, 28], [26, 14]),
  rime: effect('geada', [64, 32], [32, 16]),
  /** Dew glints twinkling over a plot at dawn, looped. */
  dew: effect('orvalho', [64, 32], [32, 16]),
  /**
   * Good luck powder (#359): shining in the joined hands, its grains in the air (one a frame), a twinkle as it lands, and
   * the glint of a plant that has it, looped.
   */
  luckInHands: { ...effect('pozinho-mao', [32, 32], [16, 18]), glows: true },
  luckDust: { ...effect('pozinho', [16, 16], [8, 8]), glows: true },
  luckPinch: { ...effect('pozinho-grao', [8, 8], [4, 4]), glows: true },
  luckGlint: effect('pozinho-brilho', [64, 56], [32, 40]),
  /** A band of fog lying low, looped. */
  fog: effect('neblina', [400, 64], [200, 40]),
} as const satisfies Record<string, EffectArt>
/** Effects of one kind playing at once, at most (a small pool each). */
export const EFFECT_POOL = 8

/**
 * Something thrown from a point of the farmer's frame onto the cell (critique 01, round 2): the can's stream from its
 * spout, a seed from the hand. `from` names the sheet point (a held piece's anchor, `<piece>.<anchor>`, or the
 * piece's id for its hand); `count` pieces of `art` leave `everyMs` apart and fly `flightMs` in an arc that
 * rises `lift` world px over the straight line, parting up to `scatter` near the end. The action's effect plays on
 * the cell when the first one lands. Drops close together read as one stream that breaks into drops near the cell.
 */
export interface WorkArc {
  art: EffectArt
  from: string
  count: number
  everyMs: number
  flightMs: number
  lift: number
  /** How far (world px) the pieces part sideways by the time they land: 0 keeps one line (a stream breaking up). */
  scatter: number
}

/** Sowing: the plantar cycle throws one seed from the hand into the cell, which puffs seeds where it lands. */
const SOWING = {
  cycle: CHARACTER_CYCLE.plant,
  effect: EFFECT.seeds,
  arc: {
    art: EFFECT.grain,
    from: HAND_POINT,
    count: 1,
    everyMs: 0,
    flightMs: 140,
    lift: atDensity(4),
    scatter: 0,
  },
} as const

/** What the farmer does for each action, and what it throws up where it lands. */
export const WORK_LOOK: Readonly<
  Partial<Record<ActionId, { cycle: CharacterCycle; effect: EffectArt; arc?: WorkArc }>>
> = {
  [ACTION.till]: { cycle: CHARACTER_CYCLE.till, effect: EFFECT.dust },
  [ACTION.water]: {
    cycle: CHARACTER_CYCLE.water,
    effect: EFFECT.splash,
    arc: {
      art: EFFECT.drop,
      from: 'regador.bico',
      count: 14,
      everyMs: 12,
      flightMs: 150,
      lift: atDensity(3),
      scatter: atDensity(3),
    },
  },
  [ACTION.plant]: SOWING,
  /** A tree seed goes into its hole like a crop's seed, and the dug hole throws up earth (#150, critic r1). */
  [ACTION.plantTree]: { ...SOWING, effect: EFFECT.dust },
  [ACTION.harvest]: { cycle: CHARACTER_CYCLE.harvest, effect: EFFECT.leaves },
}

/** Sound of each piece of plot work. */
export const WORK_SOUND = {
  [ACTION.till]: SOUND.till,
  [ACTION.plant]: SOUND.plant,
  [ACTION.water]: SOUND.water,
  [ACTION.harvest]: SOUND.harvest,
  [ACTION.plantTree]: SOUND.treePlant,
} as const satisfies Partial<Record<ActionId, string>>

/** A pulled crop jumps (critique 01): squashed for a beat, then up and gone as its icons fly to the bag. */
export const HARVEST_POP = {
  squashX: 1.15,
  squashY: 0.85,
  squashMs: 80,
  rise: atDensity(10),
  riseMs: 200,
} as const

/** A piece that takes an action (audit 01, 3.1: the well when a can is filled) squashes from its foot and springs back. */
export const PIECE_SQUASH = { scaleX: 1.08, scaleY: 0.9, ms: 110 } as const
