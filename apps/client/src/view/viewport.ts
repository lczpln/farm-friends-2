import { ART_SHORT_SIDE_PX, MIN_ZOOM } from '../constants/render'

export interface Viewport {
  /** Game size in art pixels. */
  width: number
  height: number
  /** Whole device pixels per art pixel. */
  deviceZoom: number
  /** CSS pixels per art pixel (deviceZoom / devicePixelRatio), what Phaser's scale manager takes as zoom. */
  cssZoom: number
}

/**
 * Fits the art to a screen: the short side shows at least ART_SHORT_SIDE_PX art pixels, scaled by a whole number of
 * device pixels so every art pixel is a sharp square; the long side shows as much as the screen allows.
 */
export function computeViewport(cssWidth: number, cssHeight: number, devicePixelRatio: number): Viewport {
  const deviceWidth = Math.round(cssWidth * devicePixelRatio)
  const deviceHeight = Math.round(cssHeight * devicePixelRatio)
  const shortSide = Math.min(deviceWidth, deviceHeight)
  const deviceZoom = Math.max(MIN_ZOOM, Math.floor(shortSide / ART_SHORT_SIDE_PX))
  return {
    width: Math.ceil(deviceWidth / deviceZoom),
    height: Math.ceil(deviceHeight / deviceZoom),
    deviceZoom,
    cssZoom: deviceZoom / devicePixelRatio,
  }
}
