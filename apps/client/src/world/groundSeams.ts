import Phaser from 'phaser'
import { GROUND_SEAM_OVERLAP_PX } from '../constants/render'
import { growQuad } from './tileQuad'

const SEAMLESS_TILE_NODE = 'SeamlessTile'

/** Phaser's tile quad, a hair larger than the tile, so neighbours overlap instead of only touching. */
class SeamlessTile extends Phaser.Renderer.WebGL.RenderNodes.TransformerTile {
  // Runs for every tile of every frame, so the arguments are named: a rest parameter would allocate each time.
  override run(
    drawingContext: Phaser.Renderer.WebGL.DrawingContext,
    layer: Phaser.GameObjects.GameObject,
    texturer: Phaser.Renderer.WebGL.RenderNodes.RenderNode,
    parentMatrix?: Phaser.GameObjects.Components.TransformMatrix,
    tile?: object,
  ): void {
    super.run(drawingContext, layer, texturer, parentMatrix, tile)
    growQuad(this.quad, GROUND_SEAM_OVERLAP_PX * (drawingContext.camera?.zoom ?? 1))
  }
}

/**
 * Closes the seams between a layer's iso tiles. The GPU snaps each tile's corners to its own sub-pixel grid, so where
 * a screen pixel's centre lands right on the line between two tiles, each may leave that pixel to the other and the
 * black behind the map shows as rows of dashes (zoomed out, or on any screen whose scale is not whole).
 */
export function closeTileSeams(layer: Phaser.Tilemaps.TilemapLayer): void {
  const { renderer } = layer.scene.sys
  if (!(renderer instanceof Phaser.Renderer.WebGL.WebGLRenderer)) return
  const nodes = renderer.renderNodes
  if (!nodes.hasNode(SEAMLESS_TILE_NODE)) nodes.addNodeConstructor(SEAMLESS_TILE_NODE, SeamlessTile)
  layer.setRenderNodeRole('Transformer', SEAMLESS_TILE_NODE)
}

/** Draws a sheet's nearest texel: smoothed, a frame's edge mixes in its transparent margin or the next frame. */
export function drawSharp(texture: Phaser.Textures.Texture): void {
  texture.setFilter(Phaser.Textures.FilterMode.NEAREST)
  texture.smoothPixelArt = false
}

/** Banks that only touch leave gaps between them, as tiles do: each one reaches over its neighbours too. */
export function overlapNeighbours(image: Phaser.GameObjects.Image): void {
  const { x, y, width, height } = image
  image.setPosition(x - GROUND_SEAM_OVERLAP_PX, y - GROUND_SEAM_OVERLAP_PX)
  image.setDisplaySize(width + 2 * GROUND_SEAM_OVERLAP_PX, height + 2 * GROUND_SEAM_OVERLAP_PX)
}
