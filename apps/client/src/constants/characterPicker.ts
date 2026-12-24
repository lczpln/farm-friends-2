import { atDensity, type CharacterBody, type WearSlot } from '@ff2/shared'
import type { DraftRow } from '../character/CharacterDraft'
import { LAYOUT, type OPTION_VALUE } from './entry'

/**
 * The character screen's paper: one picker for hair, beard, clothes and whatever wear comes later (Lucas 2026-12-23).
 * Every item is a close-up in a grid (a head for hair, the garment by itself for clothes); past the room they scroll.
 * Sizes in art px of the game canvas.
 */
export const PICKER_PANEL = {
  width: atDensity(156),
  height: atDensity(145),
  /** The wood around the paper, and the corners the two pictures keep when cut to size. */
  border: atDensity(3),
  woodCorner: atDensity(8),
  paperCorner: atDensity(6),
  /** The farmer's foot to the paper's top, and the paper's foot to the plank. */
  belowFoot: atDensity(7),
  aboveButtons: atDensity(7),
  /** The farmer stands no lower than this, and never so low that the paper and the plank leave the screen. */
  lowestFoot: atDensity(165),
  buttonsRoom: atDensity(43),
  /** The backdrop's grass is this far under its top, so the farmer always stands on it. */
  footOnBackdrop: atDensity(106),
} as const

/** Back and "Sortear" stand this far from the middle, at both sides of the plank. */
export const SIDE_BUTTON_X = atDensity(74)

/** The farmer's shadow on the backdrop's grass. */
export const PREVIEW_SHADOW = {
  width: atDensity(39),
  height: atDensity(10),
  raise: atDensity(2.5),
  colour: 0x1c2a10,
  alpha: 0.42,
} as const

/** A picture or colour cell: ink outline, lit top edge, shaded foot; the chosen one wears an orange wood rim. */
export const PICK_CELL = {
  ink: 0x30140f,
  rim: 0xe07b2e,
  face: 0xe9c39a,
  edge: atDensity(1),
  rimWidth: atDensity(2.5),
  lightAlpha: 0.18,
  shadeAlpha: 0.14,
  keyPrefix: 'celula:',
} as const

/** The grid of close-ups; a short row starts at the same left edge as a full one (Lucas 2026-12-24). */
export const PICK_GRID = { columns: 5, width: atDensity(26.5), height: atDensity(28), gap: atDensity(2.5) } as const
/** The grid of garments by themselves: wider cells, so a shirt keeps clear paper on both sides. */
export const GARMENT_GRID = {
  columns: 4,
  width: atDensity(33.5),
  height: atDensity(33.5),
  gap: atDensity(2.5),
} as const
export type PickGridShape = typeof PICK_GRID | typeof GARMENT_GRID

/** Scrolling: a finger that moved this far drags the grid instead of picking; the bar beside the grid; the wheel's share. */
export const PICK_SCROLL = {
  /** Inside the window, over the first row and under the last, so their outline and rim show whole. */
  inset: atDensity(3),
  dragFrom: atDensity(4),
  barWidth: atDensity(3),
  barGap: atDensity(3),
  barTrack: 0xd9ab7d,
  barHandle: 0x8a4a28,
  /** The line the rows slide under, at the window's edges. */
  edgeLine: atDensity(1),
  /** A flick (the finger still moving this shortly before it leaves) goes on for this many ms' worth of its speed. */
  heldMs: 60,
  glideShare: 120,
  glideMs: 260,
} as const

/** Which part of the standing farmer a picture shows: the height of its middle over the foot, in screen px. */
export const PICTURE_FOCUS = {
  body: atDensity(48),
  hair: atDensity(52.5),
  beard: atDensity(48.5),
  glasses: atDensity(50),
} as const

/** How much lower than the man's a body's head stands, for the close-ups of heads. */
export const HEAD_DROP: Readonly<Record<CharacterBody, number>> = { homem: 0, mulher: atDensity(3) }

/**
 * The game's frame every picture is cut from (standing, facing the viewer), as big as the farmer above; how many are drawn together (a grid row)
 * and how many drawn ones are kept to show again at once.
 */
export const WEAR_PICTURE = {
  frame: 'idle-down 0',
  scale: LAYOUT.previewScale,
  keyPrefix: 'miniatura:',
  together: 5,
  kept: 120,
} as const

/** Step 1: the name, then the two bodies side by side with their names under them. */
export const BODY_STEP = {
  nameTop: atDensity(10),
  messageTop: atDensity(31.5),
  messageTint: 0xb03020,
  cardsTop: atDensity(47),
  cardWidth: atDensity(63),
  cardHeight: atDensity(75),
  cardGap: atDensity(6),
  labelTop: atDensity(127),
} as const

/** A paper with folder tabs is this much shorter, to stand them on it; the space beside a tab's name. */
export const PICK_TABS = { room: atDensity(18), padding: atDensity(3) } as const

/**
 * Step 2: a tab for the cuts, one for the beards (only for a body that has them) and one for the glasses, then the
 * hair's colour and the skin, measured from the paper's foot.
 */
export const FACE_STEP = {
  labelLeft: atDensity(7.5),
  valueLeft: atDensity(45),
  gridTop: atDensity(5),
  belowGrid: atDensity(6),
  hairFromFoot: atDensity(42),
  skinFromFoot: atDensity(22),
  hairSwatch: { width: atDensity(11.5), gap: atDensity(3) },
  skinSwatch: { width: atDensity(16.5), gap: atDensity(4) },
} as const
/** The face step's tabs, in order: the row each picks, the middle of its pictures and whether they take the hair's colour. */
export const FACE_TABS = [
  { title: 'Cabelo', row: 'corte', focus: PICTURE_FOCUS.hair, hairColours: true },
  { title: 'Barba', row: 'barba', focus: PICTURE_FOCUS.beard, hairColours: true },
  { title: 'Óculos', row: 'oculos', focus: PICTURE_FOCUS.glasses, hairColours: false },
] as const satisfies readonly { title: string; row: DraftRow; focus: number; hairColours: boolean }[]

/** Step 3: a tab per place, its items, and its colours in rows at the paper's foot, as wide as the items over them. */
export const CLOTHES_STEP = {
  gridTop: atDensity(8),
  gridHeight: atDensity(81),
  coloursFromFoot: atDensity(35),
  swatch: { width: atDensity(15), gap: atDensity(3) },
  coloursPerRow: 8,
  rowGap: atDensity(4),
} as const
export const SWATCH_HEIGHT = atDensity(13)
/** A swatch answers this far over and under itself (half the gap to another row), and half the gap to each side. */
export const SWATCH_REACH = atDensity(3.5)

export interface ClothesTab {
  title: string
  /** The row that picks the item; absent while the place has one item only. */
  items?: DraftRow
  /** The row that picks its colour. */
  colours?: keyof typeof OPTION_VALUE
  /** The middle of its pictures over the foot. */
  focus: number
  /** Its pictures show only what is worn there, without the farmer (Lucas 2026-12-24); a hat needs the head. */
  alone?: WearSlot
}
/**
 * Rows of a garment's picture that stay, in art px over the foot, by item or else by place. A sheet holds only what
 * shows on the dressed farmer, so over a waist the shirt leaves two loose corners and the neck a loose dash.
 */
export const GARMENT_TOP: Readonly<Record<CharacterBody, Readonly<Record<string, number>>>> = {
  homem: { camisa: 25, calca: 12 },
  mulher: { calca: 13, saia: 14 },
}
/** The tabs of the clothes step, in order. A new place is one more line here. */
export const CLOTHES_TABS: readonly ClothesTab[] = [
  { title: 'Camisa', items: 'blusa', colours: 'camisa', focus: atDensity(26.5), alone: 'camisa' },
  { title: 'Calça', items: 'parte-baixo', colours: 'calca', focus: atDensity(12), alone: 'calca' },
  { title: 'Botas', colours: 'botas', focus: atDensity(3.5), alone: 'botas' },
  { title: 'Chapéu', items: 'chapeu', colours: 'cor-chapeu', focus: atDensity(53) },
]
