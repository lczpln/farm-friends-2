import { atDensity, SECOND_MS } from '@ff2/shared'

/**
 * Other players' names (#692, Lucas 2026-12-25 "nome desvia, ou some se não cabe"): small capitals on a dark chip that
 * finds a clear place by its owner, or goes while there is none. Sizes are art px on the screen: names keep their size
 * with the camera away.
 */
export const NAME_TAG = {
  colour: 0x2a2018,
  alpha: 0.72,
  letters: 0xffe7c2,
  /** Who speaks: the open microphone's lime, whole, with dark letters. */
  speaking: 0xbfe04a,
  /** The letters of a muted player, beside the crossed microphone. */
  mutedAlpha: 0.6,
  height: 16,
  /** What a name with an accented capital, or a tail under the line, adds to it. */
  accentRoom: 4,
  tailRoom: 2,
  padX: atDensity(2),
  corner: atDensity(1),
  /** The top of the plain capitals under the chip's top, and how far down their glyphs start in the font's line. */
  capitalsFrom: 3,
  capitalsInLine: 6,
  mutedGap: atDensity(1),
} as const

/** The beak on the chip's edge, always on its owner's line: half the width of each row (art px), rim and inside. */
export const NAME_BEAK = { rim: [5, 4, 3, 2, 1], inside: [3, 2, 1], rimAlpha: 0.9 } as const

/** A chip that rose hangs by a straight string from its owner's line. */
export const NAME_STRING = { fromRise: 8, halfWidth: 1, rim: 1, rimAlpha: 0.85, overHead: 4 } as const

/** What must stay in sight of a person, world px round their foot and head. */
export const NAME_BODY = {
  halfWidth: 11,
  /** Head and shoulders, from the top. */
  face: 27,
  /** A thin string may pass beside the face, never over it. */
  eyes: { halfWidth: 8, height: 20 },
  /** The body a chip under the feet must not cover, a little narrower than the face. */
  bodyHalfWidth: 9,
  /** A tap this far around a person is on them. */
  tapPad: 5,
} as const

/** Where a name may go (art px on the screen, as the chips). */
export const NAME_SPOTS = {
  /** Between a chip and its owner's head. */
  gap: 5,
  /** Between the owner's feet and a chip under them: 2 px of the world and its beak. */
  underFeet: { world: 2, beak: 5 },
  /** Clear room left over somebody else's head, so it never reads as their name. */
  otherHeadRoom: 20,
  /** The same under somebody else's feet. */
  otherFeetRoom: 12,
  /** How near, sideways, a chip counts as over or under somebody. */
  otherReach: 6,
  /** The most it rises, half of it growing with the camera away. */
  mostRise: 44,
  riseStep: 2,
  mostSide: 54,
  sideStep: 6,
  /** The owner's line stays this far inside the chip. */
  ownerInside: 6,
  /** Between two chips. */
  apart: 2,
  /** How far from a chip somebody who walked behind it is well past it. */
  wellPast: 24,
  /** How near another name the name of who walks starts to go. */
  walksAhead: 16,
  /** The most names worked out in one crowd: more never fit on a phone's width. */
  mostTogether: 12,
} as const

/** What a place costs, against 1 for each px of rise. The cheapest picture wins. */
export const NAME_COST = {
  side: 0.55,
  underFeet: 14,
  /** Leaving the place it has: a name that hops about is worse than one a little farther. */
  moves: 24,
  /** Changing who gives way to whom. */
  reorders: 14,
  /** A flaw only the name of who was tapped or speaks may have, when nothing better is left. */
  flaw: 1000,
} as const

/** Which names go first, against 1 for each px from the player: lower wins. */
export const NAME_RANK = { tapped: -40_000, speaking: -20_000 } as const

/** When names move, go and come back (ms). */
export const NAME_TIMES = {
  /** Someone who stopped this long ago stands: names make room for them. */
  settlesAfter: 250,
  /** Places are worked out again at most this often. */
  looksAgainEvery: 100,
  /** A freed place nearer the owner is taken only once it has stayed free. */
  comesDownAfter: 300,
  /** A name without room comes back only once there has been room for a while. */
  comesBackAfter: 450,
  /** A name that went for someone walking behind it is back this long after. */
  backAfterPassing: 200,
  passingFade: 90,
  hopFade: 80,
  fade: 140,
  /** The time constant of a slide. */
  slide: 55,
  tappedShows: 4 * SECOND_MS,
  /** Pauses between words do not cost a speaker their place. */
  speakerHolds: 1.5 * SECOND_MS,
} as const

/** A move shorter than this (art px) slides even beside another name; a longer one past a name fades across. */
export const NAME_SMALL_MOVE = 24
