import { atDensity } from '@ff2/shared'
import { BUBBLE_PAPER_COLOURS } from './interaction'
import { looksOf } from './treeLooks'
/** Rendering and screen fitting. The game is played upright (portrait) on phones. */

// The 324px shop frame leaves 18 art pixels on each side. The tab, frame and bag
// button must also fit beneath the HUD on phones with visible browser bars.
export const ART_PORTRAIT_WIDTH_PX = atDensity(180)
export const ART_PORTRAIT_HEIGHT_PX = atDensity(320)
export const MAX_PORTRAIT_ASPECT = ART_PORTRAIT_WIDTH_PX / ART_PORTRAIT_HEIGHT_PX
/** From this width / height on, the opening picture is the wide one (index.html and sw.js: `min-aspect-ratio: 10/17`). */
export const SPLASH_WIDE_FROM_ASPECT = 10 / 17
export const DESKTOP_MIN_WIDTH = 1200
// Logical widths never overlap: a portrait tablet reaches 480px and a desktop
// starts at 800px, leaving room for the bag beside the centre of the map.
export const TABLET_MAX_ART_WIDTH = (ART_PORTRAIT_HEIGHT_PX * 3) / 4
export const DESKTOP_MIN_ART_WIDTH = atDensity(400)
export const DESKTOP_HUD_MARGIN = atDensity(10)
export const isDesktopLayout = (width: number) => width >= DESKTOP_MIN_ART_WIDTH

/** Beyond the map's edge the world is black. */
export const BACKGROUND_COLOUR = '#000000'
export const GAME_PARENT_ELEMENT_ID = 'game'
/** Upper bound on canvas backing-buffer supersampling (canvas px per logical art px) to bound GPU fill-rate. */
export const MAX_RENDER_SCALE = 2
/**
 * How far each ground tile reaches over its neighbours (art px, on every side). More than the coarsest sub-pixel
 * step WebGL allows (1/16 canvas px) at the farthest zoom, and too little to move any texel at a whole scale.
 */
export const GROUND_SEAM_OVERLAP_PX = 1 / 8

/**
 * How far past the screen's edge a piece is still drawn (world px, `world/drawInView`), on every map. It covers a camera
 * shake and a crop leaning in the wind. The view of the same frame decides, so a fast drag needs no more; a wider margin
 * only costs draws (docs/perf/baseline.md).
 */
export const DRAW_MARGIN_PX = atDensity(32)

/**
 * See-through when the farmer walks behind (atelier's "occlusion fade"): a piece at least OCCLUDER_MIN_HEIGHT_PX tall
 * whose picture covers the farmer's body, standing in front of them, fades to OCCLUDED_ALPHA (foliage: OCCLUDED_FOLIAGE_ALPHA) over OCCLUSION_FADE_MS.
 */
export const OCCLUDER_MIN_HEIGHT_PX = atDensity(28)
export const OCCLUDED_ALPHA = 0.6
/** Foliage can go ghostly; buildings and props stay more solid so they don't wash into the grass. */
export const OCCLUDED_FOLIAGE_ALPHA = 0.45
/** A crown over a seed going in the ground (`OcclusionFade.reveal`): a mound is small, so it needs a clearer view. */
export const REVEALING_ALPHA = 0.15
/** Pieces (atlas frames) that fade as foliage. */
export const FOLIAGE_PIECES: ReadonlySet<string> = new Set([
  ...looksOf('arvore', 'arvore_cipos', 'pinheiro', 'pinheiro_araucaria'),
  'arbusto',
  'laranjeira',
  'mangueira',
  'jabuticabeira',
])
export const OCCLUSION_FADE_MS = 180
/** The farmer must be covered this long before a piece fades, and clear this long before it comes back. */
export const OCCLUSION_HIDE_AFTER_MS = 120
export const OCCLUSION_SHOW_AFTER_MS = 300
/** The farmer's body for that test, around the foot: width, and height above the foot (world px). */
export const FARMER_BODY_WIDTH_PX = atDensity(10)
export const FARMER_BODY_HEIGHT_PX = atDensity(26)
/** The farmer's copy drawn over a faded piece, so the farmer reads through it (the iso "x-ray" trick). */
export const FARMER_GHOST_ALPHA = 0.5

/**
 * A tall piece in front of the farmer opens a soft window round their body instead of fading whole (Lucas,
 * 2026-12-10, beauty pass step 3b): the piece keeps its own colours. Smaller pieces keep the fade.
 */
export const OCCLUSION_CUTOUT = {
  /** The window's radii (world px), round the middle of the farmer's body: a little taller than wide (critic). */
  radiusX: atDensity(13),
  radiusY: atDensity(16),
  /** How much of the piece the window takes away at its heart: about a third of the piece stays, so roof or trunk
   * still reads and the rim is no halo. */
  depth: 0.67,
  /** The rim's width (world px), drawn as a one-pixel checker. */
  rim: atDensity(1.5),
  /** Only pieces this tall (about twice the farmer) get a window; smaller ones keep the plain fade. */
  minHeight: atDensity(52),
  texture: 'recorte-oclusao',
} as const

/** A 0xRRGGBB number as a CSS colour. */
function cssColour(rgb: number): string {
  return `#${rgb.toString(16).padStart(6, '0')}`
}

/**
 * Shown when the browser takes the WebGL context away (an iPhone does it under memory pressure). Phaser cannot draw
 * without its context, so this one notice is a plain page element; a tap reloads, and nothing is lost because the
 * server holds the farm.
 */
export const CONTEXT_LOST_NOTICE = {
  title: 'A tela travou',
  text: 'Toque para recarregar',
  elementId: 'context-lost-notice',
  /** The parchment ramp as CSS colours, handed to style.css as custom properties (the page cannot read TS numbers). */
  cssColours: {
    '--notice-paper': cssColour(BUBBLE_PAPER_COLOURS.paper),
    '--notice-ink': cssColour(BUBBLE_PAPER_COLOURS.outline),
  },
} as const
