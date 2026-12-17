import type Phaser from 'phaser'

/** A pixel counts as inside a shape by its centre. */
const PIXEL_CENTRE = 0.5

/** How a head is cut from a baked look: the texture it is painted into, the frame it is cut from, the round cut. */
export interface HeadCut {
  /** The portrait's texture key (painted again in place). */
  key: string
  /** The look's frame the head is cut from (standing, facing the viewer). */
  frame: string
  /** The cut's radius, and its middle below the top of the head. */
  radius: number
  focusBelowHead: number
  /** The top of the head above the foot in that frame (the farm's farmer; the character screen's is twice as tall). */
  headAboveFoot: number
}

/**
 * What lies outside a circle, row by row: erased from a portrait it leaves a round cut. A graphics object, not a
 * canvas texture, because a canvas made in the same frame is not yet on the GPU when the portrait erases.
 */
function outsideCircle(scene: Phaser.Scene, radius: number): Phaser.GameObjects.Graphics {
  const size = radius * 2
  const g = scene.make.graphics({}, false)
  g.fillStyle(0x000000)
  for (let y = 0; y < size; y++) {
    const dy = y + PIXEL_CENTRE - radius
    const half = Math.sqrt(Math.max(0, radius * radius - dy * dy))
    const from = Math.round(radius - half)
    const to = Math.round(radius + half)
    if (from > 0) g.fillRect(0, y, from, 1)
    if (to < size) g.fillRect(to, y, size - to, 1)
  }
  return g
}

/**
 * Paints a character's head, cut round, from their baked look (a GPU texture, so it is stamped, not copied by the
 * CPU): the off-screen farmer's pin, a friend's line. `footX/footY` is where the foot is inside the untrimmed frame.
 */
export function paintHeadPortrait(
  scene: Phaser.Scene,
  cut: HeadCut,
  lookKey: string,
  footX: number,
  footY: number,
): void {
  const { key, radius } = cut
  if (scene.textures.exists(key)) scene.textures.remove(key)
  const texture = scene.textures.addDynamicTexture(key, radius * 2, radius * 2)
  if (!texture) throw new Error(`cannot make texture "${key}"`)
  const focusY = footY - cut.headAboveFoot + cut.focusBelowHead
  texture.stamp(lookKey, cut.frame, Math.round(radius - footX), Math.round(radius - focusY), { originX: 0, originY: 0 })
  const outside = outsideCircle(scene, radius)
  texture.erase(outside, 0, 0)
  texture.render()
  outside.destroy()
}

/**
 * A filled pixel disc ringed in another colour (drawn once per game, like the bubbles' paper): what a portrait sits on.
 */
export function ensureRingedDisc(
  scene: Phaser.Scene,
  key: string,
  radius: number,
  ring: number,
  colours: { ring: number; fill: number },
): void {
  if (scene.textures.exists(key)) return
  const size = radius * 2
  const canvas = scene.textures.createCanvas(key, size, size)
  if (!canvas) throw new Error(`cannot make texture "${key}"`)
  const context = canvas.getContext()
  const hex = (colour: number) => `#${colour.toString(16).padStart(6, '0')}`
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const d = Math.hypot(x + PIXEL_CENTRE - radius, y + PIXEL_CENTRE - radius)
      if (d > radius) continue
      context.fillStyle = hex(d > radius - ring ? colours.ring : colours.fill)
      context.fillRect(x, y, 1, 1)
    }
  }
  canvas.refresh()
}
