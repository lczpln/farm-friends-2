import { atDensity } from '@ff2/shared'
/** Rendering and screen fitting. The game is played upright (portrait) on phones. */

/** Target art pixels across the portrait width; the zoom is the whole number of device pixels closest to it. */
export const ART_PORTRAIT_WIDTH_PX = atDensity(180)
/** Never scale the art below one device pixel per art pixel. */
export const MIN_ZOOM = 1
/**
 * Widest portrait frame, as width / height. 9:16 covers every phone held upright, even with the browser's bars
 * eating height; a wider window (desktop, tablet held sideways) shows the game in a centred column of this shape.
 */
export const MAX_PORTRAIT_ASPECT = 9 / 16

/** Beyond the map's edge the world is black. */
export const BACKGROUND_COLOUR = '#000000'
export const GAME_PARENT_ELEMENT_ID = 'game'
