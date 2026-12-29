import {
  atDensity,
  bandOfFloor,
  MINE_ORE,
  MINE_ROCK_SIZE,
  ORE_ITEM_ID,
  type CrystalGem,
  type MineOre,
  type MineRockSize,
} from '@ff2/shared'
import { EFFECT } from './effects'
import { LIGHT_MAP_DEPTH, type DaylightKey } from './lighting'

/**
 * A Lavra on screen (#180, docs/design/mine.md). The mine has no day and night (Lucas 2026-12-17): its light is fixed
 * per floor, always fairly dark with the torches lit; only the first floor gets a little daylight down the way in.
 */

/**
 * The minute the mine's light is read at: midnight, so the pieces take the painted light with no warm low sun
 * (pieceSun) and the torches' lamps are on. Its colour comes from the floor's key below, never from the hour.
 */
export const MINE_LIGHT_MINUTE = 0

/** One fixed light key per depth: the world's multiply colour, the torches at full, a small glow so dark stays stone. */
const mineLight = (colour: number, glow: number): DaylightKey => ({ minute: 0, colour, lights: 1, glow })

/** The first floor: a little grey daylight comes down the way in. */
const FIRST_FLOOR_LIGHT = mineLight(0x8a8494, 0x161412)
/** Deeper floors by band of five: darker and colder, the torches doing the work; from 16 on, a breath of the gem's colour. */
const BAND_LIGHT: readonly DaylightKey[] = [
  mineLight(0x6a6880, 0x12121a),
  mineLight(0x626078, 0x0f0f1a),
  mineLight(0x5a5a74, 0x0d0d1a),
  mineLight(0x5e5270, 0x100c1a),
  mineLight(0x705654, 0x160e0c),
  mineLight(0x585b66, 0x0c1018),
]

/** The light of a floor (1 to 30). */
export function mineLightOfFloor(floor: number): DaylightKey {
  if (floor <= 1) return FIRST_FLOOR_LIGHT
  return BAND_LIGHT[Math.min(BAND_LIGHT.length - 1, bandOfFloor(floor))]!
}

/** The pieces-atlas frame a rock shows by its size and ore (#188). */
export const MINE_ROCK_FRAME: Readonly<Record<MineRockSize, Readonly<Record<MineOre, string>>>> = {
  [MINE_ROCK_SIZE.small]: {
    [MINE_ORE.stone]: 'rocha_pequena',
    [MINE_ORE.copper]: 'rocha_pequena-cobre',
    [MINE_ORE.silver]: 'rocha_pequena-prata',
    [MINE_ORE.gold]: 'rocha_pequena-ouro',
    [MINE_ORE.amethyst]: 'rocha_pequena-ametista',
    [MINE_ORE.topaz]: 'rocha_pequena-topazio',
    [MINE_ORE.diamond]: 'rocha_pequena-diamante',
  },
  [MINE_ROCK_SIZE.big]: {
    [MINE_ORE.stone]: 'rocha_grande',
    [MINE_ORE.copper]: 'rocha_grande-cobre',
    [MINE_ORE.silver]: 'rocha_grande-prata',
    [MINE_ORE.gold]: 'rocha_grande-ouro',
    [MINE_ORE.amethyst]: 'rocha_grande-ametista',
    [MINE_ORE.topaz]: 'rocha_grande-topazio',
    [MINE_ORE.diamond]: 'rocha_grande-diamante',
  },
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
  [ORE_ITEM_ID.amethyst]: 0xd9a6ff,
  [ORE_ITEM_ID.topaz]: 0xffb07a,
  [ORE_ITEM_ID.diamond]: 0xbdf0ff,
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
 * says which pickaxe it asks for like the trees ("Precisa de cobre" + its icon, Lucas 2026-12-18), held `noteHoldMs`, then shrinking away.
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
  /** A step at the boarded mouth before Dona Cida's letter came (#184; Lucas 2026-12-26). */
  boarded: 'A mina está tapada',
  /** A step at the boarded mouth while her letter waits unread in the mailbox: it points there. */
  boardedLetterWaiting: 'Tá tapada. Será que chegou carta no correio?',
} as const

/**
 * The cart ride (#184, issue): the cart with the farmer in it rolls out of view down the rails (`outMs`, ease in), the
 * map loading shows, and it rolls in at the other floor (`inMs`, ease out) from `tiles` up the rails, fading in. The
 * farmer then hops out to where the room put them, in front of the cart. Rails run along the cart's long side (+u).
 */
export const CART_RIDE_FEEL = {
  outMs: 560,
  inMs: 560,
  tiles: 5,
  frontFrame: 'zona-mina-cacamba-frente',
  /** Height of the seated farmer's feet above the rails. */
  seatLift: atDensity(11),
  hopMs: 400,
  hopHeight: atDensity(20),
  /** Change pose in the air, with the boots clear of the near wall. */
  rimCrossing: 0.5,
  /** Keep the near wall opaque until the farmer has faded to avoid seeing boots through the boards. */
  riderFadeStart: 0.5,
  wallFadeStart: 0.8,
  /** The rails rattle the tub: it jumps up this much (px) on every rail joint, this often (tiles rolled). */
  rattlePx: atDensity(1),
  rattleEveryTiles: 0.35,
  /** Dust kicked up at the wheels every this many tiles rolled, and a bigger puff where the cart stops. */
  dustEveryTiles: 0.8,
  stopDustScale: 1.4,
} as const

/** A cart stop in words. */
export const cartStopLabel = (floor: number): string => `Andar ${floor}`
/** What the cart's bubble does: it opens the list of stops (#649). Not written on screen (Lucas). */
export const CART_LIST_LABEL = 'Viajar'

/** The mine's mouth on the Morro (#184, art #189): boarded until the mine letter is read, then open with lit lanterns. */
export const MINE_MOUTH_FRAME = { boarded: 'mina-boca_fechada', open: 'mina-boca' } as const

/** The way back up from the floors with no way out (Lucas 2026-12-27): the edge pin with the cart. */
export const CART_PIN = {
  /** Without its rails: their ends touched the ring of the pin (critic). */
  icon: 'cacamba-sem-trilho',
  /** The cart around its foot (world px): the pin shows once none of it is in view. */
  halfWidth: atDensity(18),
  height: atDensity(26),
} as const

/** The way to the mine on the Morro (Lucas 2026-12-26): the edge pin with its mouth. */
export const MINE_PIN = {
  icon: 'desbloqueio-mina',
  /** The opening and its lanterns around the middle of the door (world px): the pin shows once none of it is in view. */
  halfWidth: atDensity(40),
  height: atDensity(60),
} as const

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

/** Shared progress on the passage rock, drawn above the hitters and their energy labels. */
export const PASSAGE_BAR = {
  /** The bar's middle this far over the rock's top: clear of the hitters' name chips and the "-1" (proof r1). */
  overRock: atDensity(22),
  /** Show the hitter count above the stone frame. */
  hittersAbove: atDensity(6),
  /** It springs up and fades like the theft bar; the fill slides to each new count. */
  appearMs: 140,
  fadeMs: 200,
  fillMs: 120,
  /**
   * While the rock is being hit, the other players' name chips within this many tiles of it hide (critic r1: names,
   * the bolt and the "-1" of several miners stacked into noise); they come back when the blows stop.
   */
  quietNamesTiles: 1.6,
} as const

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

/**
 * The wall crystals' notes, in semitones off their sound: from the left of the screen to the right they go round a
 * major pentatonic scale, so crystals tapped in a row make a tune whatever the order.
 */
export const CRYSTAL_NOTES = [-5, -3, 0, 2, 4] as const
/** Each gem's floors ring in a key of their own, the diamond the highest (semitones). */
export const CRYSTAL_KEY: Readonly<Record<CrystalGem, number>> = { amethyst: -2, topaz: 0, diamond: 3 }

/** Cida's quiet trace in the wall. No player input is timed. */
export const WALL_ECHO = {
  handprints: 'maos-da-serra',
  // The same powder catches a little torchlight on dark stone and stains the lighter paper.
  stoneTint: 0xd99478,
  stoneAlpha: 0.58,
  paperTint: 0x934f39,
  paperAlpha: 0.73,
  hintEveryMs: 8500,
  firstHintMs: 4800,
  beatMs: 680,
  showMs: 5000,
  revealMs: 450,
  fadeMs: 900,
  aboveTips: atDensity(7),
  stampY: atDensity(11),
} as const

/** A crystal rung by a tap: its points glint one after another while it shivers. */
export const CRYSTAL_RING = {
  /** Its points by height, as shares of its picture: the first one struck glints first. */
  tallTips: [
    [0.6, 0.06],
    [0.24, 0.14],
    [0.74, 0.34],
  ],
  lowTips: [
    [0.59, 0.1],
    [0.08, 0.16],
  ],
  /** The next point glints this long after the last, as the sound's answering note. */
  staggerMs: 90,
  growMs: 70,
  fadeMs: 320,
  fromScale: 0.4,
  /** The shiver: this far to each side (art px), so many times. */
  shiverPx: 1,
  shiverMs: 35,
  shivers: 3,
  /**
   * One crystal rings again only after this long, so a drumming finger piles up no sound and stays under the room's
   * message limit. Each crystal rests by itself: a tune over several of them keeps its pace.
   */
  restMs: 150,
} as const

/** The glint's arms take the metal's colour. */
export const ORE_GLINT_TINT: Readonly<Record<Exclude<MineOre, 'stone'>, number>> = {
  [MINE_ORE.copper]: 0xffa45c,
  [MINE_ORE.silver]: 0xdff0ff,
  [MINE_ORE.gold]: 0xffe066,
  [MINE_ORE.amethyst]: 0xcf8cff,
  [MINE_ORE.topaz]: 0xff9466,
  [MINE_ORE.diamond]: 0x8fe6ff,
}
