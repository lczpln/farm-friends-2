import type Phaser from 'phaser'
import { MAX_RENDER_SCALE } from '../constants/render'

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

/** Backing-buffer scale (canvas px per logical art px), capped at MAX_RENDER_SCALE to bound GPU fill-rate. */
export function computeRenderScale(cssZoom: number, dpr: number): number {
  const safeDpr = Number.isFinite(dpr) && dpr > 0 ? dpr : 1
  const safeZoom = Number.isFinite(cssZoom) && cssZoom > 0 ? cssZoom : 1
  return Math.min(MAX_RENDER_SCALE, Math.max(1, safeZoom * safeDpr))
}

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
 * Keeps the WebGL canvas backing buffer at physical screen resolution (up to MAX_RENDER_SCALE) while preserving
 * Phaser's logical art-pixel space (`scale.width`, `scale.height`, cameras, HUD, input and offscreen FBOs).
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

  const sync = () => {
    const logicalW = game.scale.width
    const logicalH = game.scale.height
    const cssZoom = game.scale.zoom
    const renderScale = computeRenderScale(cssZoom, window.devicePixelRatio || 1)
    const bufW = Math.round(logicalW * renderScale)
    const bufH = Math.round(logicalH * renderScale)
    if (game.canvas.width !== bufW || game.canvas.height !== bufH) {
      game.canvas.width = bufW
      game.canvas.height = bufH
    }
    // ScaleManager skips style sizing when cssZoom === 1, which would show the hi-DPI canvas at 2x/3x CSS size.
    game.canvas.style.width = `${Math.floor(logicalW * cssZoom)}px`
    game.canvas.style.height = `${Math.floor(logicalH * cssZoom)}px`
    game.scale.updateBounds()
    ;(renderer as { drawingBufferHeight: number }).drawingBufferHeight = gl.drawingBufferHeight
    if (onCanvas()) {
      wrapper.updateViewport({ viewport: [0, 0, logicalW, logicalH] }, true)
      wrapper.updateScissorBox({ scissor: { box: [0, 0, logicalW, logicalH] } }, true)
    }
  }

  game.scale.on('resize', sync)
  sync()
  return sync
}
