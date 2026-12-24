import type { CharacterLook } from '@ff2/shared'
import Phaser from 'phaser'
import { ENTRY_DOLL_CYCLES } from '../constants/character'
import { FARMER_PIN } from '../constants/ui'
import { headAboveFootOfLook } from '../constants/village'
import { Paperdoll } from '../entities/Paperdoll'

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

/**
 * A character's head and shoulders cut from the look they walk in at the world's own size, hat and all, like the
 * farmer's pin: a friend's line and the medallion on their gate. Rejects when the look could not be dressed.
 */
export function walkingHead(
  scene: Phaser.Scene,
  look: CharacterLook,
  key: string,
  radius: number,
): Promise<string | undefined> {
  return bakedHead(scene, look, {
    key,
    radius,
    focusBelowHead: FARMER_PIN.portraitFocusBelowHead,
    headAboveFoot: headAboveFootOfLook(look),
  })
}

/** Cut the front-facing head from the same outfit the character wears in the world. */
export async function bakedHead(
  scene: Phaser.Scene,
  look: CharacterLook,
  { key, radius, focusBelowHead, headAboveFoot }: Omit<HeadCut, 'frame'>,
): Promise<string | undefined> {
  if (scene.textures.exists(key)) return key
  const doll = new Paperdoll(scene, look, ENTRY_DOLL_CYCLES)
  try {
    await doll.ready
    // Another request for the same speaker may have finished in the meantime.
    if (scene.textures.exists(key)) return key
    const { sprite } = doll
    const frameName = FARMER_PIN.portraitFrame
    if (!sprite.active || !scene.textures.get(sprite.texture.key).has(frameName)) return undefined
    // A packed look's frames are trimmed: the foot sits in the untrimmed frame (`realWidth`), which the stamp keeps.
    const frame = scene.textures.getFrame(sprite.texture.key, frameName)
    paintHeadPortrait(
      scene,
      { key, frame: frameName, radius, focusBelowHead, headAboveFoot },
      sprite.texture.key,
      sprite.originX * frame.realWidth,
      sprite.originY * frame.realHeight,
    )
    return key
  } finally {
    // The stamp is drawn at the next render: the look must still be there then.
    scene.game.events.once(Phaser.Core.Events.POST_RENDER, () => doll.sprite.destroy())
  }
}
