import {
  ART_PORTRAIT_WIDTH_PX,
  ART_PORTRAIT_HEIGHT_PX,
  DESKTOP_MIN_WIDTH,
  DESKTOP_MIN_ART_WIDTH,
  TABLET_MAX_ART_WIDTH,
} from '../constants/render'

export interface Viewport {
  width: number
  height: number
  cssZoom: number
}

/** Fit one logical layout into the safe CSS rectangle. DPR affects rasterisation
 * only. Integer logical dimensions keep art and hit areas in the same space.
 * Taller phones reveal more of the world. Desktop fills the available rectangle. */
export function computeViewport(cssWidth: number, cssHeight: number, finePointer: boolean): Viewport {
  const desktop = finePointer && cssWidth >= DESKTOP_MIN_WIDTH
  const minWidth = desktop ? DESKTOP_MIN_ART_WIDTH : ART_PORTRAIT_WIDTH_PX
  const cssZoom = Math.min(cssWidth / minWidth, cssHeight / ART_PORTRAIT_HEIGHT_PX)
  const width = Math.round(cssWidth / cssZoom)
  return {
    width: desktop ? width : Math.min(width, TABLET_MAX_ART_WIDTH),
    height: Math.max(ART_PORTRAIT_HEIGHT_PX, Math.round(cssHeight / cssZoom)),
    cssZoom,
  }
}
