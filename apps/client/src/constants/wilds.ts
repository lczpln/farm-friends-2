import { atDensity, FRUIT_TREE_SPACING, TIER_NAMES, WILD_FRAME, type Facing, type ToolId, type Vec2 } from '@ff2/shared'
import { ACTION, type ActionId } from './interaction'
import { CHARACTER_CYCLE, type CharacterCycle } from './character'
import { EFFECT, type EffectArt } from './effects'

/**
 * The clearing actions (Lucas 2026-12-10): the foice on weeds, the machado on trees and stumps, twigs by hand; the
 * picareta on rocks (Lucas 2026-12-11).
 */
export type WildAction = typeof ACTION.cut | typeof ACTION.chop | typeof ACTION.gather | typeof ACTION.mine

const WILD_ACTIONS: ReadonlySet<ActionId> = new Set([ACTION.cut, ACTION.chop, ACTION.gather, ACTION.mine])

export function isWildAction(action: ActionId): action is WildAction {
  return WILD_ACTIONS.has(action)
}

/**
 * How a blow plays: the farmer's cycle, how long it takes and when the tool lands in it (ms from its start, the
 * cycle's event frame in art/characters; workTiming.test.ts checks them against the exported sheet).
 */
export const WILD_SWING: Readonly<
  Record<WildAction, { cycle: CharacterCycle; durationMs: number; impactMs: number; whooshMs?: number }>
> = {
  /**
   * The foice: an 8-frame sword stroke (wind-up held, the cut on frame 4) plus the pause on the cut; its whoosh
   * (foice_zas) starts as the blade leaves the wind-up, so it peaks on the cut.
   */
  [ACTION.cut]: { cycle: CHARACTER_CYCLE.cut, durationMs: 700 + 70, impactMs: 330, whooshMs: 200 },
  /** The axe: wound up level, swung into the trunk (frame 3) plus the pause on the bite. */
  [ACTION.chop]: { cycle: CHARACTER_CYCLE.chop, durationMs: 560 + 90, impactMs: 250 },
  /**
   * The picareta: raised over the head and brought down hard on the rock (frame 3), held on the bite (the hit pause),
   * then pulled free.
   */
  [ACTION.mine]: { cycle: CHARACTER_CYCLE.mine, durationMs: 650 + 120, impactMs: 300 },
  /** Twigs: a deep stoop held while they are gathered (catar "pick" at frame 3). */
  [ACTION.gather]: { cycle: CHARACTER_CYCLE.gather, durationMs: 650, impactMs: 270 },
}

/**
 * Where the farmer stands to strike (tiles from the piece's foot): beside weeds, a step off a trunk, close over a
 * rock so the pick lands on it. The stand is inside the server's WILD_REACH_TILES so the blow is never refused for reach.
 */
export const WILD_STAND_TILES = { weeds: 0.55, trunk: 0.95, rock: 0.75 } as const
/** Stand points tried around the foot, this many, evenly round it; the reachable one nearest the farmer wins. */
export const WILD_STAND_DIRECTIONS = 8
/** This near a place worked out for the axe (trunkStands, tiles) the farmer is on it: no shuffle of a pixel or two. */
export const TRUNK_STAND_SLACK_TILES = 0.08
/**
 * Where the axe bites (Lucas 2026-12-25: it went through the tree from some sides): `heightPx` over the ground, and
 * `deepPx` into the wood from the side he stands on.
 */
export interface AxeBite {
  heightPx: number
  deepPx: number
}
/** In a trunk, as high as the drawn axe is on the cycle's hit frame; the head is seen beside the trunk, not over it. */
export const TRUNK_BITE: AxeBite = { heightPx: 20, deepPx: 5 }
/** A stump or a storm's trunk ends lower than that: he strikes down on its top, or the axe would stop in the air. */
export const LOW_WOOD_BITE: AxeBite = { heightPx: 13, deepPx: 12 }
/** The axe's head goes on this far ahead of the middle of its edge: this toe is what bites. */
export const AXE_TOE_PX = 8
/** The stumps, bare or with a sapling on them. */
export const STUMP_STAGES: ReadonlySet<string> = new Set([
  WILD_FRAME.stump,
  WILD_FRAME.stumpSapling,
  WILD_FRAME.pineStumpSapling,
])
/**
 * The ways he faces to chop, when there is room: straight up or down the screen his own hat or the trunk hides the
 * axe, and the blow seems to miss.
 */
export const CHOP_FACINGS: readonly Facing[] = ['left', 'right', 'up-left', 'up-right', 'down-left', 'down-right']
/** Where a trunk's width is read in its picture (px over its foot), and the widest one is to each side of the foot. */
export const TRUNK_LOOK = { heightsPx: [20, 16, 12], mostPx: 14 } as const
/** The torn up root of a storm's trunk, as far as it goes to each side of where it stood (px): struck on its rim. */
export const LYING_ROOT_PX = 20
/** Walks to a piece before giving up, when something stops the farmer out of its reach. */
export const WILD_WALK_TRIES = 3

/**
 * What a blow looks like on the piece (Lucas 2026-12-10: movement, animation and look tell what happens): a tree
 * shudders from its foot.
 */
export const WILD_HIT_FEEL = {
  /**
   * A trunk struck shivers (Lucas 2026-12-11: "a árvore tremer um pouco"): it leans this far (degrees) away from the
   * blow and shakes back and forth `shivers` times about its foot, dying out, in this long; leaves shake loose
   * (SHAKEN_LEAVES).
   */
  shakeDegrees: 3.5,
  shivers: 3,
  shakeMs: 340,
  /**
   * The axe bites (Lucas 2026-12-11: a sideways blow with an impact on the tree): the farmer holds the bite this long,
   * the camera gives a small knock and chips burst at the axe's edge (AXE_CHIPS).
   */
  holdMs: 90,
  cameraShakeMs: 80,
  cameraShakeIntensity: 0.003,
} as const

/** The ripe fruit is pulled off a tree: a short jerk of the crown, softer than an axe's blow. */
export const FRUIT_PICK_FEEL = { shakeDegrees: 3, shivers: 2, shakeMs: 240 } as const

/**
 * The last blow is the hardest one (Lucas 2026-12-25): more chips, a longer hold on the bite, a harder knock, and its
 * chop sounds lower than the ones before it, which climb a scale, with the wood cracking over it.
 */
export const LAST_BLOW_FEEL = {
  holdMs: 140,
  cameraShakeMs: 110,
  cameraShakeIntensity: 0.005,
  semitones: -2,
} as const

/** How a blow of the axe that landed plays: the last one, or one the trunk stands. */
export const chopFeelOf = (isLast: boolean) => (isLast ? LAST_BLOW_FEEL : WILD_HIT_FEEL)

/**
 * Wood chips burst where the axe's edge bites (`edge`, the point of the held axe on the cycle's impact frame), already
 * open (the strip's first frame is one speck) and `backPx` toward the farmer. With no edge to read (another player's picture still loading) they come
 * off the trunk on the farmer's side, this high.
 */
export const AXE_CHIPS = {
  edge: 'machado.fio',
  hitFrame: 3,
  fromFrame: 1,
  backPx: atDensity(3),
  towardTiles: 0.3,
  liftPx: atDensity(10),
} as const

/**
 * An axe too weak for the trunk (Lucas 2026-12-25: it looked like a good blow): the swing steps back off it (the
 * cycle's frames) with a dull knock, rattles in his hands and is over `overMs` after the knock (critic: longer read as
 * stuck); the trunk gives a hair, and no chip or leaf flies.
 */
export const WEAK_AXE_FEEL = {
  bounceFromFrame: 3,
  bounceToFrame: 2,
  bounceMs: 90,
  rattlePx: 1,
  rattleEveryMs: 40,
  rattles: 2,
  overMs: 250,
  joltPx: atDensity(1),
  joltMs: 90,
  semitones: -6,
  gain: 0.7,
} as const

/**
 * The views of the rocar cycle drawn from the mirrored model (art/characters homem/mulher "mirror"): there the foice
 * is in the far hand and the stroke runs the other way on screen (critic r6: in the up-right view the wind-up stood
 * over the hat), so the slash arc turns the other way too.
 */
export const ROCAR_MIRRORED: readonly Facing[] = ['up-right']

/**
 * The foice's stroke read as a sword cut (Lucas 2026-12-10: "um efeito de corte como de espada"): a bright crescent
 * swept round the farmer through the weeds in front of him, thick at its head and thinning to nothing at its tail,
 * falling as it goes, the way the blade travels on screen; the farmer holds the cut a beat (the hit pause) and the camera gives a nudge.
 */
export const SLASH_FEEL = {
  /** Round the farmer's foot, in tiles; the arc runs from this angle (degrees off the line to the weeds) to minus it. */
  radiusTiles: 0.85,
  fromDegrees: 70,
  /** How high the blade passes over the ground: at the start of the arc and at its end. */
  startLiftPx: atDensity(14),
  endLiftPx: atDensity(4),
  /** The crescent's widest (at its head) and the share of the arc it covers behind the head. */
  widthPx: atDensity(8),
  tailShare: 0.6,
  /** The head runs the arc in this long, then the tail catches up and it is gone. */
  sweepMs: 80,
  fadeMs: 110,
  /** Pale green glow, then a cream core along the outer edge (the blade's lit side). */
  glowColour: 0xcfeaa0,
  coreColour: 0xfff8e0,
  coreShare: 0.45,
  /** The farmer holds the cut this long (the hit pause), and the camera nudges. */
  holdMs: 70,
  shakeMs: 70,
  shakeIntensity: 0.0025,
} as const

/**
 * The cut clump: its top is thrown off along the stroke, turning over as it falls and fades; a stubble of its foot
 * stays a moment and fades (the weeds grow back from it, slowly).
 */
export const WEEDS_CUT_FEEL = {
  /** The share of the clump's height left standing as stubble. */
  stubbleShare: 0.32,
  stubbleRestMs: 900,
  stubbleFadeMs: 300,
  /**
   * The top is flung low (critic r5) and sideways on the screen, away from the farmer (critic r6): this far past the
   * clump (px), and at least this far from the farmer's middle, so what rises from it is never lifted over his head
   * (TOUCH_FEEDBACK.nearFarmer); it lands this far below the lower of the clump's and the farmer's feet.
   */
  throwSidePx: atDensity(6),
  throwClearPx: atDensity(22),
  throwDropPx: atDensity(2),
  throwHopPx: atDensity(6),
  throwSpinDegrees: 80,
  throwMs: 320,
  restMs: 250,
  throwFadeMs: 200,
  /** Loose blades flung out at the cut, the arc's colours: how many, how high, how long, spin. */
  bladeCount: 4,
  /** The blades fan out this wide (radians) round the sideways throw, this far (px). */
  bladeSpread: 1.2,
  bladeReachPx: [atDensity(8), atDensity(20)],
  bladeHopPx: atDensity(8),
  bladeMs: 340,
  bladeSpinDegrees: 300,
  bladeSizePx: [atDensity(1), atDensity(4)],
} as const

/** What the weeds give flies to the bag once the cut top has landed. */
export const WEEDS_LANDS_MS = WEEDS_CUT_FEEL.throwMs + WEEDS_CUT_FEEL.restMs

/**
 * A tree's fall, timed on the sound arvore_cai (creak, leaves rushing, the trunk landing at 1.15 s): a copy of the
 * tree leans a little away from the farmer while it creaks, then tips over, slowly then fast, lands with a bounce, a
 * puff of dust and a small camera jolt, and fades; the stump stays.
 */
export const TREE_FALL_FEEL = {
  /** The lean starts on the frame the stump shows (critic r15: a still tree beside its stump reads as a bug). */
  leanDegrees: 10,
  leanMs: 300,
  leanEase: 'Sine.easeOut',
  degrees: 86,
  ms: 850,
  ease: 'Quad.easeIn',
  bounceDegrees: 6,
  bounceMs: 150,
  fadeMs: 320,
  /** It lies whole through its bounce, this long after landing, before it fades. */
  liesMs: 300,
  /** The camera jolts when it lands (Phaser camera shake: ms and intensity). */
  shakeMs: 140,
  shakeIntensity: 0.004,
  /** Where the dust and the leaves rise: this far (tiles) from the foot, along the fall. */
  dustTiles: [1.2],
  dustScale: 1,
  leavesTiles: [1.2],
} as const

/**
 * A big tree lands like one (Lucas 2026-12-25): dust all along its trunk, leaves at its crown, a harder jolt, and it
 * fades as it breaks into its many logs, so they never lie under it.
 */
export const BIG_TREE_FALL_FEEL = {
  ...TREE_FALL_FEEL,
  liesMs: 0,
  shakeMs: 180,
  shakeIntensity: 0.007,
  dustTiles: [0.5, 1.3, 2.1],
  dustScale: 1.5,
  leavesTiles: [1.9, 2.6],
} as const

/**
 * A fallen tree breaks into its wood (Lucas 2026-12-11: as many logs as go into the bag): one log per lenha the server
 * rolled hops out along the fall (tiles), spinning, bounces, rests a beat and flies itself into the Bolsa.
 */
export const LOGS_TUMBLE_FEEL = {
  iconId: 'tora',
  staggerMs: 70,
  hopMs: 320,
  hopPx: atDensity(14),
  spinDegrees: 200,
  bouncePx: atDensity(3),
  bounceMs: 90,
  /** On the grass this long before it flies to the bag: long enough to count them, no longer. */
  restMs: 180,
} as const

/**
 * Where the logs of a piece come out and land, along the line it fell or lies on (`logHops`). Each leaves the wood at
 * its own place of `leaves` (shares of the line) and lands at its place of `lands`, off the line by the next of `aside`
 * (tiles; positive is nearer the camera).
 */
export interface LogSpread {
  leaves: readonly [number, number]
  lands: readonly [number, number]
  aside: readonly number[]
}
/** A small tree's few logs come from its foot; a big tree's and a storm trunk's, from all along it (Lucas 2026-12-25). */
export const LOG_SPREAD = {
  smallTree: { leaves: [0, 0], lands: [0.4, 1], aside: [0.3, -0.1, 0.2] },
  bigTree: { leaves: [0.1, 0.8], lands: [0.25, 1], aside: [0.45, -0.25, 0.15, 0.6, -0.05] },
  stormTrunk: { leaves: [0.1, 0.8], lands: [0, 1.05], aside: [0.55, -0.4, 0.2, 0.8, -0.15] },
  stump: { leaves: [0, 0], lands: [0.7, 1], aside: [0.35, -0.15] },
} as const satisfies Record<string, LogSpread>
/** How far (tiles) from its foot the logs of a piece that stood there may land, along its fall. */
export const LOGS_REACH_TILES = { smallTree: 1.1, bigTree: 2.6, stump: 0.8 } as const

/**
 * From the last blow until the trunk hits the ground: the tree breaks into its logs then (or on the server's answer,
 * if that comes later), and anything else it dropped flies to the bag.
 */
export const TREE_TRUNK_LANDS_MS = TREE_FALL_FEEL.leanMs + TREE_FALL_FEEL.ms

/**
 * Where the crown's middle sits in a standing tree's picture, as a share of its height from the top (measured on
 * `arvore`). A storm's falling copy turns about its foot and shortens so this point lands on the lying trunk's crown
 * (critic r1: no pop or jump between the two); a falling tree's shadow lies under it.
 */
export const CROWN_FROM_TOP = 0.26

/**
 * A storm blows a big tree down while the owner is on the farm (#305): it tips slowly, easing in, lands as the trunk
 * lying on the grass with dust and leaves along it, and the camera jolts once (Phaser shake: ms and intensity).
 */
export const STORM_FALL_FEEL = {
  ms: 1200,
  ease: 'Quad.easeIn',
  /** The copy and the trunk cross-fade on landing (critic r2: short, no lingering see-through copy). */
  fadeMs: 80,
  shakeMs: 150,
  shakeIntensity: 0.006,
  /** The trunk knocks on the grass once it lands (world px up and back). */
  knockPx: atDensity(1),
  knockMs: 70,
  /**
   * Cream dust puffs on the ground along the bare trunk, as shares of the way from the root to the crown (critic r2:
   * never over the green crown, where they barely show), and their size.
   */
  dustAlong: [0.1, 0.35, 0.6],
  dustScale: 1.5,
  /** Loose leaves jump from the crown (shares of the way from the root). */
  leavesAlong: [0.8, 1],
} as const

/**
 * Two points of each lying trunk's picture, in art px from its pivot (measured on the #308 art): the trunk's base by the
 * root plate, where the falling tree's foot slides to as it tips, and the middle of the crown, where its crown lands.
 */
export const FALLEN_TRUNK_POINTS: Readonly<Record<string, Readonly<{ base: Vec2; crown: Vec2 }>>> = {
  'arvore-caida_desce-direita': { base: { x: -47, y: -34 }, crown: { x: 25, y: 8 } },
  'arvore-caida_desce-esquerda': { base: { x: 48, y: -33 }, crown: { x: -27, y: 9 } },
}

/**
 * The last blow on a trunk a storm left (#305) breaks it (Lucas 2026-12-25: it was gone in a blink): it cracks and sags
 * in dust along the wood and leaves at the crown, the camera jolts, and it fades as its logs come out over it, from all
 * along it, `logsAfterMs` later.
 */
export const TRUNK_SPLIT_FEEL = {
  ms: 380,
  ease: 'Quad.easeIn',
  scaleY: 0.8,
  shakeMs: 150,
  shakeIntensity: 0.006,
  logsAfterMs: 200,
} as const

/**
 * A pulled stump is wrenched up out of the ground, tilting away from the farmer, and gone (toco_arrancar's thud at
 * 0.45 s); what it gives comes out only then.
 */
export const STUMP_PULL_FEEL = {
  liftPx: atDensity(10),
  tiltDegrees: 18,
  ease: 'Back.easeIn',
  ms: 450,
  fadesAfterMs: 330,
  fadeMs: 120,
} as const

/** Picked twigs are drawn up into the farmer's hands (this high over his foot), shrinking, and are gone. */
export const TWIGS_PICK_FEEL = { handPx: atDensity(14), scale: 0.6, ease: 'Sine.easeIn', ms: 260 } as const

/**
 * A blow on a rock that still stands (Lucas 2026-12-11: like the tree): the rock jolts down and back on the bite, the
 * farmer holds it, the camera knocks a little harder than the axe's, and stone chips with a spark burst on his side.
 */
export const ROCK_HIT_FEEL = {
  squashY: 0.9,
  stretchX: 1.06,
  squashMs: 140,
  /** The hit-stop on the bite (critic r1: 1 to 2 frames). */
  holdMs: 120,
  cameraShakeMs: 90,
  cameraShakeIntensity: 0.004,
  chipsTowardTiles: 0.35,
} as const

/**
 * The last blow breaks the rock into its stones (Lucas 2026-12-11: as many as go into the bag): the rock swells and
 * bursts in dust and chips, and one stone per pedra the server rolled hops out round it, bounces, rests a beat and
 * flies itself into the Bolsa.
 */
export const ROCK_BREAK_FEEL = {
  iconId: 'pedra',
  /** Stones are drawn smaller than the bag's icon: chunks off a rock, not boulders. */
  stoneScale: 0.55,
  swellScale: 1.12,
  burstMs: 160,
  shakeMs: 140,
  shakeIntensity: 0.005,
  /** The stones fan round the rock, away from the farmer: this far (tiles), across this angle (radians). */
  reachTiles: [0.55, 1.1],
  fanRadians: 2.2,
  staggerMs: 50,
  hopMs: 280,
  hopPx: atDensity(12),
  spinDegrees: 160,
  bouncePx: atDensity(2),
  bounceMs: 80,
  restMs: 180,
} as const

/**
 * What another player got out of a rock flies to them, shrinking into their hands (`toHeightShare` of the way up to the
 * head). How much it was is theirs to know: a plain rock always shows this many stones.
 */
export const OTHERS_LOOT_FEEL = {
  stones: 3,
  ms: 240,
  ease: 'Quad.easeIn',
  toHeightShare: 0.5,
  endScale: 0.4,
} as const

/**
 * What a rock shows between blows and after it breaks (critic 2026-12-11): a crack over its face (icons racha-1, then
 * racha-2 from half the blows), sized to the rock and dropped a little below its middle; once broken, gravel on
 * turned earth (piece cascalho) lies flat where it stood, whole for `rubbleWholeFor` of its day, then fading
 * evenly until the ground is grass again.
 */
export const ROCK_MARKS = {
  crackIcons: ['racha-1', 'racha-2'],
  /** The crack's 32 px icon covers a rock this tall (px) at scale 1, and never grows past crackMaxScale. */
  crackFitPx: 30,
  crackMaxScale: 1.6,
  crackDrop: 0.08,
  overRock: 0.01,
  rubbleFrame: 'cascalho',
  rubbleWholeFor: 0.25,
} as const

/**
 * A blow the tool is too weak for (critic r1: show it, few words): the pickaxe bounces off with a clang, a spark and a
 * shake of the rock (the axe: WEAK_AXE_FEEL), and a short toast with the icon of the tier it needs. Told to wait its turn instead, the thing
 * shakes and a paper over it says the same for `noteHoldMs`, as on the mine's rocks.
 */
export const TOO_WEAK_FEEL = { shakeMs: 120, holdMs: 140, noteHoldMs: 1800 } as const

/**
 * The icon of each tool at each tier: the starting iron is the tool's own icon; the next tiers are its linked
 * variants (copper keeps the id `bronze` it had, drawn by the copper "-madeira" variant until the tier icons are redrawn).
 */
const TIER_ICON_SUFFIX: readonly string[] = ['', '-bronze', '-prata', '-ouro', '-diamante']

/** Refusal when the tool's tier is too low (critic r1: short): "Precisa de cobre" (pt-BR). */
export function needTierText(tier: number): string {
  return `Precisa de ${TIER_NAMES[tier] ?? TIER_NAMES.at(-1)}`
}

/** The icon of a tool at a tier, for the refusal's toast. */
export function toolTierIcon(tool: ToolId, tier: number): string {
  return `ferramenta-${tool}${TIER_ICON_SUFFIX[tier] ?? ''}`
}

/** Toasts for clearing refusals (pt-BR). */
export const WILD_TEXT = {
  seedFound: 'Achou uma semente!',
  /** Tilling or planting where weeds stand (Lucas 2026-12-10: clear the cell first). */
  clearFirst: 'Roce o mato antes',
  /** A tree seed tapped where it has no room (#150): grass all round, away from other trees. */
  fruitSpacing: 'Frutíferas a ' + FRUIT_TREE_SPACING + ' espaços de distância',
  /** The second tap that cuts a fruit tree down (Lucas 2026-12-28): its sapling comes back, its time grown does not. */
  fellFruitTree: { lead: 'Cortar mesmo?', text: 'A muda recomeça do zero', above: true },
  /** Its fruit ripened before the axe got there. */
  pickFruitFirst: 'Cate a fruta antes',
  treeNeedsRoom: 'Precisa de espaço em volta',
  treeClosesWay: 'Aqui fecharia a passagem',
  /** The first locked bubble tapped on a friend's farm, whatever it is of (#405, #439): said once per visit. */
  ownerOnly: 'Só o dono mexe aqui',
} as const

/**
 * With a seed in hand on the Morro, a free place counts as seen only inside this share of the view, clear of the HUD at
 * the top and the seed's chip at the bottom; with none there the view glides to the nearest.
 */
/** The crowns over a seed just thrown on the Morro turn see-through for this long, so its mound is seen going in. */
export const FOREST_SEED_SEEN_MS = 2500

export const FOREST_PLACES_SEEN = { viewShare: 0.7 } as const

/** What the Morro says (#320). */
export const FOREST_TEXT = {
  alreadyFelled: 'Alguém já derrubou essa',
  noSeed: 'Falta uma semente de árvore',
  weakAxe: 'Precisa de machado de cobre',
  tooFar: 'Chegue mais perto',
  /** Nowhere on the hill has room for another tree. */
  full: 'Não cabe mais árvore no Morro',
} as const

/** A cell refused for a tree seed (#150): its mark shakes reddish for 300 ms. */
export const TREE_ROOM_REFUSED_MARK = { px: atDensity(1), swings: 3, ms: 300, tint: 0xc0503a } as const

/** The red cell and dashed cross of a refused tree seed: thick enough for the farm's grass and the Morro's crowns. */
export const TREE_SEED_REFUSED = {
  width: atDensity(1.5),
  colour: TREE_ROOM_REFUSED_MARK.tint,
  fillAlpha: 0.45,
} as const

/** A dashed edge on the ground: tree clearance and the bica's watered strip. */
export const DASHED_EDGE = { width: atDensity(1), dash: atDensity(3) } as const

/**
 * A rock or weeds growing by themselves while the farm is on screen (#147, #209; the atelier recipe `aparecer` as the
 * issue sets it): it pops from its foot, from this scale to full with an overshoot (Back.Out), solid from the first
 * frame (critic: a fade showed the grass through it, green), and puffs of the dust the hoe raises spread round its foot,
 * more, wider and bigger for a big rock (critic r1). No sound. What grew while away simply stands there.
 */
/** What a wild thing throws up round its foot as it grows on screen. */
export interface AppearPuffs {
  effect: EffectArt
  count: number
  spreadTiles: number
  scale: number
}

/** How a wild thing pops up as it grows: from this scale to full, over this long, with this ease. */
export interface GrowPop {
  fromScale: number
  ms: number
  ease: string
}

/**
 * A stump's sapling turning into its tree while the farm is on screen (#149, critic r1): the crown doubles, so it
 * swells from nearly its size (a jump from 0.6 read as a new tree landing), with more and bigger dust puffs; the
 * client also shakes a few leaves loose from the new crown (FallingLeaves.shakeLoose).
 */
export const TREE_GROW_FEEL = {
  pop: { fromScale: 0.85, ms: 260, ease: 'Back.Out' } as GrowPop,
  puffs: { effect: EFFECT.dust, count: 5, spreadTiles: 0.5, scale: 1.4 } as AppearPuffs,
  /** Handfuls of leaves shaken loose, each a blow's worth (critic r2: one handful hardly showed at 1x). */
  leafShakes: 2,
} as const

export const WILD_APPEAR_FEEL = {
  fromScale: 0.6,
  ms: 280,
  ease: 'Back.Out',
  /** Puffs round the foot: this effect, this many, this far out (tiles), at this scale; sized to what grew. */
  puffs: { effect: EFFECT.dust, count: 3, spreadTiles: 0.3, scale: 1 } as AppearPuffs,
  puffsByFrame: {
    [WILD_FRAME.bigRock]: { effect: EFFECT.dust, count: 4, spreadTiles: 0.6, scale: 1.5 },
    // Weeds only pop (#148, critic): earth dust read as pebbles round them, and they do not come out of the soil.
    [WILD_FRAME.weeds]: null,
  } as Readonly<Record<string, AppearPuffs | null>>,
} as const
