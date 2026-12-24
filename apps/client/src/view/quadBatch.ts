import type Phaser from 'phaser'

const QUAD_BATCH_NODE = 'BatchHandlerQuad'

/** The Phaser batch that draws every image, sprite and bitmap text; undefined without WebGL. */
export function quadBatchOf(game: Phaser.Game): Phaser.Renderer.WebGL.RenderNodes.BatchHandlerQuad | undefined {
  const { renderer } = game
  if (!renderer || !('renderNodes' in renderer)) return undefined
  const node = renderer.renderNodes.getNode(QUAD_BATCH_NODE)
  return (node as Phaser.Renderer.WebGL.RenderNodes.BatchHandlerQuad | null) ?? undefined
}
