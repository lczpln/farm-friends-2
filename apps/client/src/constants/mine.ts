import { atDensity, MINE_ORE, ORE_ITEM_ID, type MineOre } from '@ff2/shared'
import { EFFECT } from './effects'
import { BUBBLE_PAPER_COLOURS } from './interaction'
import { LIGHT_MAP_DEPTH, type DaylightKey } from './lighting'
import type { PaperBarLook } from '../ui/kit/paperBar'

/**
 * A Lavra on screen (#180, docs/design/mine.md). The mine has no day and night (Lucas 2026-12-17): its light is fixed
 * per floor, always fairly dark with the torches lit; only the first floor gets a little daylight down the way in.
 */

/**
 * The minute the mine's light is read at: midnight, so the pieces take the painted light with no warm low sun
 * (pieceSun) and the torches' lamps are on. Its colour comes from the floor's key below, never from the hour.
 */
export const MINE_LIGHT_MINUTE = 0

/** One fixed light key per depth: the world's multiply colour, the torches at full, a small lift so dark stays stone. */
const mineLight = (colour: number, glow: number): DaylightKey => ({ minute: 0, colour, lights: 1, glow })

/** The first floor: a little grey daylight comes down the way in. */
const FIRST_FLOOR_LIGHT = mineLight(0x8a8494, 0x0a0908)
/** Deeper floors by band (floors 2-5, 6-10, 11-15): darker and colder, the torches doing the work. */
const BAND_LIGHT: readonly DaylightKey[] = [
  mineLight(0x6a6880, 0x08080c),
  mineLight(0x626078, 0x07070c),
  mineLight(0x5a5a74, 0x06060c),
]

/** The light of a floor (1 to 15). */
export function mineLightOfFloor(floor: number): DaylightKey {
  if (floor <= 1) return FIRST_FLOOR_LIGHT
  return BAND_LIGHT[Math.min(BAND_LIGHT.length - 1, Math.floor((floor - 1) / 5))]!
}

/** The pieces-atlas frame a rock of each ore shows (#188): small rocks for stone and copper, big ones for silver and gold. */
export const MINE_ROCK_FRAME: Readonly<Record<MineOre, string>> = {
  [MINE_ORE.stone]: 'rocha_pequena',
  [MINE_ORE.copper]: 'rocha_pequena-cobre',
  [MINE_ORE.silver]: 'rocha_grande-prata',
  [MINE_ORE.gold]: 'rocha_grande-ouro',
}
/** A rock this player broke today shows as gravel until 05:00. */
export const MINE_BROKEN_ROCK_FRAME = 'cascalho'
/** Rocks are drawn as pieces with ids past the map's own (they come from the room, not from Tiled). */
export const MINE_ROCK_PIECE_FIRST_ID = 1_000_000

/** The name card shown on arriving: the mine and the floor. */
export const mineFloorName = (floor: number): string => `A Lavra · Andar ${floor}`

/**
 * The ore of a broken rock (#181 mockup): one lump hops out of the gravel in an arc, swells to 1.3 and back, then flies
 * into the Bolsa while "+2 cobre" rises where it was.
 */
export const ORE_HOP_FEEL = {
  hopPx: atDensity(12),
  hopMs: 260,
  /** The lump is drawn a little smaller than the Bolsa's icon (a chunk off the rock), and swells from it. */
  lumpScale: 0.8,
  swellScale: 1.3,
  /** A cream rim round the lump (critic r1: it vanished on the dark floor): copies this far out on each side. */
  rimPx: atDensity(1),
  rimColour: 0xf4e4c1,
  /** At the top of the hop it glints: a white flash this long. */
  glintMs: 70,
  glintColour: 0xffffff,
  /** The lump lands this far from the rock (tiles), on the side away from the farmer. */
  reachTiles: 0.6,
} as const

/** The "+N" beside the ore's icon is in the metal's colour (critic r1: icon, not the word). */
export const ORE_LABEL_TINT: Readonly<Record<string, number>> = {
  [ORE_ITEM_ID.copper]: 0xf0a06a,
  [ORE_ITEM_ID.silver]: 0xe4ebf2,
  [ORE_ITEM_ID.gold]: 0xffd75e,
}

/**
 * The rock's labels are staggered (critic r1): "-2" on each blow, then the ore's "+N" over the rock's top when the
 * lump lands, then the blows' XP last and higher.
 */
export const MINE_LABELS = {
  /** The XP rises this long after the ore's label, and this much higher. */
  xpAfterMs: 300,
  xpAbove: atDensity(14),
} as const

/**
 * A pickaxe too weak for the rock (#182): the swing plays to the bite, then the pickaxe bounces back up (the cycle's
 * frames 3 to 1 over `bounceMs`) while the rock jolts `joltPx` and back, with the denied sound. A paper over the rock
 * says which pickaxe it asks for like the trees ("Precisa de bronze" + its icon, Lucas 2026-12-18), held `noteHoldMs`, then shrinking away.
 */
export const WEAK_PICKAXE_FEEL = {
  bounceFromFrame: 3,
  bounceToFrame: 1,
  bounceMs: 120,
  joltPx: atDensity(1),
  noteHoldMs: 1800,
} as const

/** Toasts and papers of the mine (pt-BR). */
export const MINE_TEXT = {
  locked: (level: number): string => `A mina abre no Nível ${level}`,
  /** Everyone on the floor, when the passage rock breaks (#183). */
  passageOpened: 'A passagem abriu!',
  /** Under the passage bar while several hit it. */
  hitters: (count: number): string => `${count} batendo`,
  /** A step at the boarded mouth before Dona Cida's letter came (#184; default wording, for Lucas to check). */
  boarded: 'A boca da mina tá tapada',
  /** A step at the boarded mouth while her letter waits unread in the mailbox: it points there. */
  boardedLetterWaiting: 'Tá tapada. Será que chegou carta na caixa?',
} as const

/**
 * The cart ride (#184, issue): the cart with the farmer in it rolls out of view down the rails (`outMs`, ease in), the
 * map loading shows, and it rolls in at the other floor (`inMs`, ease out) from `tiles` up the rails, fading in. The
 * farmer then hops out to where the room put them, in front of the cart. Rails run along the cart's long side (+u).
 */
export const CART_RIDE_FEEL = {
  outMs: 400,
  inMs: 400,
  tiles: 5,
  /** The farmer sits this far behind the cart's foot (tiles, along -v), so the tub hides the legs. */
  seatBehind: 0.15,
  /** The hop out of the cart onto the floor. */
  hopOut: { crouchScaleY: 0.85, crouchMs: 80, flyMs: 260, lift: atDensity(10), landScaleY: 0.9, landMs: 120 },
  /** The rails rattle the tub: it jumps up this much (px) on every rail joint, this often (tiles rolled). */
  rattlePx: atDensity(1),
  rattleEveryTiles: 0.35,
  /** Dust kicked up at the wheels every this many tiles rolled, and a bigger puff where the cart stops. */
  dustEveryTiles: 0.8,
  stopDustScale: 1.4,
} as const

/** The farmer walks this close to the cart's foot to ride (tiles): clear of its footprint, inside the room's reach. */
export const CART_STAND_TILES = 1.6

/** Under the cart's bubbles: the floor each one rides to. */
export const cartStopCaption = (floor: number): string => `Andar ${floor}`

/** The mine's mouth in the village (#184, art #189): boarded until the mine letter is read, then open with lit lanterns. */
export const MINE_MOUTH_FRAME = { boarded: 'mina-boca_fechada', open: 'mina-boca' } as const

/** A step at the boarded mouth: the boards rattle (a short side jolt, there and back) with the soft no. */
export const MINE_MOUTH_FEEL = {
  joltPx: atDensity(1),
  joltMs: 50,
  jolts: 2,
} as const

/** The floor's passage rock (#183): the cracked boulder and, once broken, the open stair with its rubble. */
export const MINE_PASSAGE_FRAME = 'pedra-passagem'
export const MINE_STAIR_FRAME = 'pedra-passagem_quebrada'
/** The passage rock's piece id: just under the day's rocks' (it is no map piece either). */
export const MINE_PASSAGE_PIECE_ID = MINE_ROCK_PIECE_FIRST_ID - 1

/**
 * Everyone's blows on the passage rock (#183): a paper bar with a cold blue fill (the crack's light) over the rock
 * while anyone hits it, and "3 batendo" under it when several do. Same paper as the theft bar.
 */
export const PASSAGE_BAR = {
  width: atDensity(34),
  height: atDensity(9),
  rim: atDensity(1),
  paper: atDensity(1),
  /** The bar's middle this far over the rock's top: clear of the hitters' name chips and the "-1" (proof r1). */
  overRock: atDensity(22),
  /** The "N batendo" line's foot this far over the bar's middle (under it, it sat on the rock's crack). */
  hittersAbove: atDensity(6),
  colours: {
    ink: BUBBLE_PAPER_COLOURS.outline,
    paper: BUBBLE_PAPER_COLOURS.paper,
    paperLight: BUBBLE_PAPER_COLOURS.light,
    track: BUBBLE_PAPER_COLOURS.fibre,
    fill: 0x6aa6dc,
    fillLight: 0xc4e2fa,
    fillDark: 0x3c6894,
  },
  /** It springs up and fades like the theft bar; the fill slides to each new count. */
  appearMs: 140,
  fadeMs: 200,
  fillMs: 120,
  /**
   * While the rock is being hit, the other players' name chips within this many tiles of it hide (critic r1: names,
   * the bolt and the "-1" of several miners stacked into noise); they come back when the blows stop.
   */
  quietNamesTiles: 1.6,
} as const satisfies PaperBarLook & Record<string, unknown>

/**
 * The passage rock breaking (#183, the `quebrar` recipe played in code): the rock strains (a quick shake in whole
 * pixels), the crack flashes white for a frame, it shatters (stone chips and dust thrown round its foot) and its
 * pieces drop into the hole and fade, while the camera shakes 2 px for 200 ms. Then the open stair pops up from its
 * foot (`aparecer`: from `stairFromScale` with an overshoot) in a ring of dust.
 */
export const PASSAGE_BREAK_FEEL = {
  strainMs: 160,
  /** The strain's steps, px sideways, one per `strainStepMs`. */
  strainSteps: [0, -1, 1, -1, 1, 0].map((px) => atDensity(px)),
  strainStepMs: 27,
  /** Two frames at 20 fps (critic r2: the break must read stronger than a blow's 50 ms). */
  flashMs: 100,
  flashColour: 0xffffff,
  /** The rock's pieces sink this far into the hole as they fade, and shrink to this scale. */
  fallPx: atDensity(10),
  fallScale: 0.85,
  fallMs: 300,
  /** Chips and dust thrown out round the foot: this many of each, this far out (tiles). */
  chips: 4,
  puffs: 5,
  spreadTiles: 0.45,
  dust: EFFECT.dust,
  stoneChips: EFFECT.stoneChips,
  cameraShakeMs: 200,
  /** The camera's shake, in screen px (Phaser takes a share of the view). */
  cameraShakePx: 2,
  /** The stair appears once the pieces are half gone. */
  stairAfterMs: 150,
  /** The blows' "+N XP" rises this long after the break, once the bar has gone (critic r1: it sat on the bar). */
  xpAfterMs: 460,
  /** The crowd's name chips stay hidden this long after the break, so the show and the "+N XP" read alone. */
  namesBackAfterMs: 1200,
  stairFromScale: 0.6,
  stairMs: 280,
  stairEase: 'Back.Out',
} as const

/**
 * A glint over an ore rock's vein (#181, #188 critic): the light map darkens the nuggets with the rock, so a small
 * star drawn over the light map blinks slowly on every standing ore rock and players find ore in the dark. Drawn in
 * code from these rows (provisional, like the bubble's padlock): `#` the white core, `+` the arms the metal's colour.
 */
export const ORE_GLINT = {
  key: 'brilho-minerio',
  rows: [
    '....+....',
    '....+....',
    '...+#+...',
    '..+###+..',
    '++#####++',
    '..+###+..',
    '...+#+...',
    '....+....',
    '....+....',
  ],
  core: 0xffffff,
  /** Over the light map (it multiplies the world), under the names and bubbles. */
  depth: LIGHT_MAP_DEPTH + 1,
  /** Where on the rock: this share of its height up from the foot, this share of its width off the middle. */
  heightShare: 0.45,
  sideShare: 0.18,
  blinkMs: 260,
  restMs: 1700,
  /** Each rock blinks at its own moment: up to this much later than the others. */
  phaseMs: 1400,
} as const

/** The glint's arms take the metal's colour. */
export const ORE_GLINT_TINT: Readonly<Record<Exclude<MineOre, 'stone'>, number>> = {
  [MINE_ORE.copper]: 0xffa45c,
  [MINE_ORE.silver]: 0xdff0ff,
  [MINE_ORE.gold]: 0xffe066,
}
