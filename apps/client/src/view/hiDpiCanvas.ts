import type Phaser from 'phaser'
import { CRISP_FROM_SCREEN_PX, FAR_SHARE_MOST } from '../constants/graphics'
import { graphics } from '../graphics/Graphics'
import { FAR_ZOOM } from './worldZoom'

/** Phaser.Core.Events.POST_STEP, by its name so the rules here are tested without Phaser. */
const POST_STEP = 'poststep'

type Box4 = [number, number, number, number]

interface GlWrapperLike {
  state: {
    bindings: { framebuffer: { webGLFramebuffer: WebGLFramebuffer | null } | null }
    viewport: Box4
    scissor: { box: Box4 }
  }
  updateViewport(state: { viewport: Box4 }, force?: boolean): void
  updateScissorBox(state: { scissor: { box: Box4 } }, force?: boolean): void
}

export interface CanvasFit {
  /** Canvas px per art px. */
  scale: number
  /** Whether the screen shows each canvas px as a hard square; else it blends them. */
  isCrisp: boolean
}

/**
 * How large the canvas is drawn for a screen of `cssZoom` * `dpr` px an art px, at `mostScale` at most (GraphicsLook).
 * Past one, always the screen's own px shared by a whole number: each canvas px then covers as many of them as any
 * other, so the picture is never blurred by being stretched. With the camera away from the world (`worldZoom`) at every
 * level at least a canvas px to each art px, or eyes and outlines would melt into what is beside them.
 */
export function canvasFit(cssZoom: number, dpr: number, mostScale: number, worldZoom = 1): CanvasFit {
  const safeDpr = Number.isFinite(dpr) && dpr > 0 ? dpr : 1
  const safeZoom = Number.isFinite(cssZoom) && cssZoom > 0 ? cssZoom : 1
  const screenPx = Math.max(1, safeZoom * safeDpr)
  const near = mostScale > 1 ? screenPx / Math.ceil(screenPx / mostScale) : 1
  const scale = worldZoom < 1 ? Math.max(near, farScale(screenPx, worldZoom)) : near
  return { scale, isCrisp: screenPx / scale >= CRISP_FROM_SCREEN_PX }
}

/** A canvas px to each art px of a world drawn smaller, by a whole share of the screen's px where one is near enough. */
function farScale(screenPx: number, worldZoom: number): number {
  const enough = Math.min(screenPx, 1 / worldZoom)
  const share = screenPx / Math.max(1, Math.floor(screenPx * worldZoom))
  return share <= enough * FAR_SHARE_MOST ? share : enough
}

/** Whether a camera on screen sees its world from away: the player's own zoom, or a lookout's. */
const isWorldAway = (game: Phaser.Game): boolean =>
  game.scene.scenes.some(({ sys, cameras }) => sys.settings.active && sys.settings.visible && cameras.main?.zoom < 1)

/** Maps a logical GL rect [x, y, w, h] into physical canvas pixels when drawing to the main canvas framebuffer. */
export function scaleCanvasRect(
  box: readonly number[],
  logicalW: number,
  logicalH: number,
  canvasW: number,
  canvasH: number,
): Box4 {
  const sx = logicalW > 0 ? canvasW / logicalW : 1
  const sy = logicalH > 0 ? canvasH / logicalH : 1
  return [
    Math.round((box[0] ?? 0) * sx),
    Math.round((box[1] ?? 0) * sy),
    Math.round((box[2] ?? 0) * sx),
    Math.round((box[3] ?? 0) * sy),
  ]
}

/**
 * Creates a canvas with a WebGL context that has MSAA disabled. Phaser 4's `smoothPixelArt` forces `antialiasGL: true`
 * (4x MSAA), which adds heavy framebuffer/fill-rate overhead without helping axis-aligned 2D pixel-art quads.
 */
export function createNoMsaaCanvas(): HTMLCanvasElement {
  const canvas = document.createElement('canvas')
  canvas.getContext('webgl', {
    alpha: false,
    depth: true,
    stencil: true,
    antialias: false,
    premultipliedAlpha: true,
    preserveDrawingBuffer: false,
  })
  return canvas
}

/**
 * Keeps the WebGL canvas backing buffer as large as the device's graphics level allows (canvasFit), up to the screen's
 * own resolution, while preserving Phaser's logical art-pixel space (`scale.width`, `scale.height`, cameras, HUD, input
 * and offscreen FBOs).
 *
 * Why: without this, zooming out to FAR_ZOOM (0.67) squeezes 1.5x more art into a 1x backing buffer, dropping
 * rows and columns of pixels even when the phone display has 3x physical pixels available.
 */
export function installHiDpiCanvas(game: Phaser.Game): () => void {
  const renderer = game.renderer as Phaser.Renderer.WebGL.WebGLRenderer & {
    drawingBufferHeight: number
  }
  const gl = renderer.gl
  const wrapper = (renderer as unknown as { glWrapper?: GlWrapperLike }).glWrapper
  if (!gl || !wrapper) return () => {}

  const onCanvas = () => !wrapper.state.bindings.framebuffer?.webGLFramebuffer

  wrapper.updateViewport = (state, force = false) => {
    const raw = state.viewport
    const next: Box4 = onCanvas()
      ? scaleCanvasRect(raw, renderer.width, renderer.height, game.canvas.width, game.canvas.height)
      : [raw[0], raw[1], raw[2], raw[3]]
    const cur = wrapper.state.viewport
    const different = next[0] !== cur[0] || next[1] !== cur[1] || next[2] !== cur[2] || next[3] !== cur[3]
    if (different) wrapper.state.viewport = next
    if (different || force) gl.viewport(next[0], next[1], next[2], next[3])
  }

  wrapper.updateScissorBox = (state, force = false) => {
    const raw = state.scissor.box
    let next: Box4
    if (!onCanvas()) {
      next = [raw[0], raw[1], raw[2], raw[3]]
    } else if (
      raw[0] === 0 &&
      raw[2] === renderer.width &&
      raw[3] === renderer.height &&
      (raw[1] === 0 || raw[1] === gl.drawingBufferHeight - renderer.height)
    ) {
      // WebGLRenderer.resize passes y = drawingBufferHeight - logicalHeight for the full-canvas scissor.
      next = [0, 0, game.canvas.width, game.canvas.height]
    } else {
      next = scaleCanvasRect(raw, renderer.width, renderer.height, game.canvas.width, game.canvas.height)
    }
    const cur = wrapper.state.scissor.box
    const different = next[0] !== cur[0] || next[1] !== cur[1] || next[2] !== cur[2] || next[3] !== cur[3]
    if (different) wrapper.state.scissor.box = next
    if (different || force) gl.scissor(next[0], next[1], next[2], next[3])
  }

  let isAway = false
  const sync = () => {
    const logicalW = game.scale.width
    const logicalH = game.scale.height
    const cssZoom = game.scale.zoom
    const { scale, isCrisp } = canvasFit(
      cssZoom,
      window.devicePixelRatio || 1,
      graphics.look.mostScale,
      isAway ? FAR_ZOOM : 1,
    )
    const bufW = Math.round(logicalW * scale)
    const bufH = Math.round(logicalH * scale)
    if (game.canvas.width !== bufW || game.canvas.height !== bufH) {
      game.canvas.width = bufW
      game.canvas.height = bufH
    }
    // ScaleManager skips style sizing when cssZoom === 1, which would show the hi-DPI canvas at 2x/3x CSS size.
    game.canvas.style.width = `${Math.floor(logicalW * cssZoom)}px`
    game.canvas.style.height = `${Math.floor(logicalH * cssZoom)}px`
    game.canvas.style.imageRendering = isCrisp ? 'pixelated' : 'auto'
    game.scale.updateBounds()
    ;(renderer as { drawingBufferHeight: number }).drawingBufferHeight = gl.drawingBufferHeight
    if (onCanvas()) {
      wrapper.updateViewport({ viewport: [0, 0, logicalW, logicalH] }, true)
      wrapper.updateScissorBox({ scissor: { box: [0, 0, logicalW, logicalH] } }, true)
    }
  }

  game.scale.on('resize', sync)
  graphics.watch(sync)
  // Before the frame is drawn, so none is ever lost: a canvas is wiped as its size changes.
  game.events.on(POST_STEP, () => {
    if (isWorldAway(game) === isAway) return
    isAway = !isAway
    sync()
  })
  sync()
  return sync
}
