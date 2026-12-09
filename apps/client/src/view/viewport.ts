import { ART_PORTRAIT_WIDTH_PX, MAX_PORTRAIT_ASPECT, MIN_COLUMN_ART_PX, MIN_ZOOM } from '../constants/render'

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
 * Fits the art to a window in portrait. A window wider than a phone gets a centred portrait column
 * (MAX_PORTRAIT_ASPECT). The zoom is the whole number of device pixels per art pixel that shows closest to
 * ART_PORTRAIT_WIDTH_PX across, so every art pixel stays a sharp square; the height shows as much as fits. The column
 * is never narrower than MIN_COLUMN_ART_PX when the window has room: the zoom steps down a whole step rather than
 * leave it narrower, and a wide, short window widens its column past 9:16.
 */
export function computeViewport(cssWidth: number, cssHeight: number, devicePixelRatio: number): Viewport {
  const frameCssWidth = Math.min(cssWidth, cssHeight * MAX_PORTRAIT_ASPECT)
  const deviceWidth = Math.round(frameCssWidth * devicePixelRatio)
  const deviceHeight = Math.round(cssHeight * devicePixelRatio)
  const windowDeviceWidth = Math.round(cssWidth * devicePixelRatio)
  let deviceZoom = Math.max(MIN_ZOOM, Math.round(deviceWidth / ART_PORTRAIT_WIDTH_PX))
  while (deviceZoom > MIN_ZOOM && windowDeviceWidth / deviceZoom < MIN_COLUMN_ART_PX) deviceZoom -= 1
  const columnDeviceWidth = Math.min(windowDeviceWidth, Math.max(deviceWidth, MIN_COLUMN_ART_PX * deviceZoom))
  return {
    width: Math.floor(columnDeviceWidth / deviceZoom),
    height: Math.ceil(deviceHeight / deviceZoom),
    deviceZoom,
    cssZoom: deviceZoom / devicePixelRatio,
  }
}
