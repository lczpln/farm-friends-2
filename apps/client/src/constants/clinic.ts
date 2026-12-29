import { atDensity, vec2 } from '@ff2/shared'
import { SOUND } from './audio'

export const DOCTOR_TARGET = 'wilso'

export const ACUPUNCTURE_TEXT = {
  gain: (energy: number) => `+${energy} energia`,
  tomorrow: 'Volte amanhã',
} as const

export const ACUPUNCTURE_SOUNDS = [
  SOUND.lieDown,
  SOUND.yawn,
  SOUND.crystalTall,
  SOUND.windChime,
  SOUND.xpIn,
  SOUND.denied,
]

/** The session as its patient sees it (#880): art px, tiles and ms. */
export const ACUPUNCTURE_SHOW = {
  /** Where the farmer lies: on the stretcher's middle, the head on its pillow. */
  bed: { at: vec2(1.1, 2), risePx: atDensity(10) },
  climb: { hopPx: atDensity(6), ms: 620, settleMs: 260 },
  /** The view comes twice as near while he works, over the stretcher and clear of his talk. */
  closeUp: { zoom: 2, ms: 900, fromFootPx: vec2(8, 24) },
  wake: { yawnMs: 340, sitMs: 160 },
  /** Wilso goes round to the wall's side, so the patient lies before him and never behind him. */
  doctorPath: [vec2(2.3, 1.15), vec2(1.45, 1.15)],
  /** The first three needles take their time, the rest are in before anyone could complain. */
  needleAfterMs: [420, 520, 520, 100, 90, 90, 80, 80, 70, 70],
  needleRestMs: 180,
  /** Each one rings a little higher (semitones). */
  needleNotes: [0, 2, 4, 7, 9, 12, 14, 16, 19, 21],
  needleGain: 0.5,
  /** The farmer feels only the first three. */
  jolt: { px: atDensity(2), ms: 70, last: 2 },
  admireMs: 800,
  dark: { colour: 0x0b0710, fadeMs: 620, holdMs: 1500 },
  /** Asleep in the dark. */
  marks: { count: 3, everyMs: 460, ms: 1300, risePx: atDensity(22), driftPx: atDensity(12), fromPx: vec2(-20, -38) },
  reward: { afterMs: 160, aboveHeadPx: atDensity(20), holdMs: 420, flyMs: 430, semitones: 5, restMs: 260 },
  /** What the others in the room see of it, from the patient lying still: they never know when the talk is tapped away. */
  watched: { needlesAfterMs: 280, wakesAfterMs: 5_400, wakeMs: 1_100 },
} as const

/** A needle: a thin steel pin with a red bead, stuck in from above, each one leaning its own way. */
export const NEEDLE = {
  pin: { heightPx: 8, colour: 0xe6eef4 },
  bead: { sizePx: 2, outlinePx: 1, colour: 0xe8503c, light: 0xffb8a0, outline: 0x3a1c18 },
  fallPx: atDensity(7),
  fallMs: 80,
  quiver: { px: 1, ms: 45, times: 2 },
  /** Along the patient, from the foot of the drawn figure as they lie (px), in the order they go in. */
  places: [
    { x: -3, y: -11, lean: 0 },
    { x: 4, y: -7, lean: 1 },
    { x: -15, y: -20, lean: 0 },
    { x: -8, y: -14, lean: -1 },
    { x: 9, y: -3, lean: 1 },
    { x: 1, y: -10, lean: 0 },
    { x: -20, y: -17, lean: -1 },
    { x: 6, y: -10, lean: 1 },
    { x: -25, y: -16, lean: 0 },
    { x: -5, y: -8, lean: -1 },
  ],
} as const
