import { atDensity, type ReputationTitle } from '@ff2/shared'

/** The Profile's reputation row (#646, Lucas's approved mockup): the title, a two-sided track and one moving number. */
export const REPUTATION_BAR = {
  /** The whole section under the XP bar. */
  height: atDensity(31),
  /** Room for the thief at the left end and the heart at the right. */
  iconRoom: atDensity(15),
  iconSize: atDensity(13),
  trackHeight: atDensity(6),
  /** Middle of the track, and top of the numbers under it, from the section's top. */
  trackY: atDensity(18),
  scaleY: atDensity(23),
  zeroWidth: 2,
  /** The number's paper tab. */
  marker: { height: atDensity(9), padding: atDensity(3), radius: 5 },
  colours: {
    rim: 0x30140f,
    marker: 0xffe2c7,
    bad: { light: 0xffc27a, body: 0xf0822c, shade: 0xb9551a },
    good: { light: 0x9bd35c, body: 0x5a9c33, shade: 0x3b6d24 },
  },
  scaleAlpha: 0.75,
  /** The small face has no "+": the one before the +100 is drawn, its arms this long, this far from the number. */
  plus: { arm: 6, thick: 2, gap: 3, ink: 0x5a2c18 },
  /** A new score seen as the menu opens slides from the last one shown. */
  slideMs: 450,
} as const

export const GOOD_ICON = 'coracao'

export const REPUTATION_TEXT = {
  label: 'Reputação',
  title: {
    topBad: 'Rei dos Ladrões',
    bad: 'Malandro',
    neutral: 'Neutro',
    good: 'Gente Boa',
    topGood: 'Coração de Ouro',
  } satisfies Record<ReputationTitle, string>,
} as const

/** The tag beside a price that reputation changed. */
export const PERK_TAG = {
  width: 90,
  height: 40,
  notch: 9,
  hole: 3,
  /** The rows' middles; the hole sits on the upper one, clear of the title's whole width. */
  percentY: -8,
  labelY: 9,
  good: { fill: 0xa9d873, light: 0xc9ee98, rim: 0x3f6f24, label: REPUTATION_TEXT.title.good },
  bad: { fill: 0xf2b544, light: 0xffd883, rim: 0x8a4f12, label: REPUTATION_TEXT.title.bad },
} as const
