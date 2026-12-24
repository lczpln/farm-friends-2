import type Phaser from 'phaser'

const modes = new WeakMap<Phaser.Renderer.WebGL.WebGLRenderer, number>()

/**
 * The light map's blend: twice the map times what is drawn under it, so half grey (LIGHT_MAP_SHARE) changes nothing
 * and a lamp or a low sun can make the art up to twice as bright. A light that multiplies keeps black black: the
 * void past the map and the shadows never turn grey, as they did with light added on top.
 */
export function lightBlendMode(scene: Phaser.Scene): number {
  const renderer = scene.renderer as Phaser.Renderer.WebGL.WebGLRenderer
  let mode = modes.get(renderer)
  if (mode === undefined) {
    const { gl } = renderer
    renderer.addBlendMode([gl.DST_COLOR, gl.SRC_COLOR], gl.FUNC_ADD)
    // Phaser 4.2.1 answers an index one too low, so the mode is looked up where it was put.
    mode = renderer.blendModes.length - 1
    modes.set(renderer, mode)
  }
  return mode
}
