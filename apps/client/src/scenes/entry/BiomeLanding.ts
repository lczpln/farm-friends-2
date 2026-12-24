import { ART_DENSITY, type Biome } from '@ff2/shared'
import type Phaser from 'phaser'
import { EFFECT } from '../../constants/effects'
import { BIOME_BURST, BIOME_TINT, CARD_GLOW, ENTRY_DEPTH } from '../../constants/entry'
import { LOOP_FOREVER, stripFrameNames } from '../../entities/asepriteSheet'
import { ditherLevel } from '../../ui/levelUp/rayMath'
import { burstFrom, greyLeaf } from './biomeLandingArt'

/** Between the veil and the card: what comes out from behind it. */
const BEHIND_CARD = ENTRY_DEPTH.overlay - 0.5
const BYTE = 255
const CHANNELS = 4

/** The light round the card's frame as the drawn biome lands (#710): dithered steps in art px, brightest at the wood. */
export function glowRound(scene: Phaser.Scene, card: Phaser.GameObjects.Image, biome: Biome): Phaser.GameObjects.Image {
  const { key, reach, levels, maxAlpha, fadeMs } = CARD_GLOW
  const width = Math.ceil(card.width / ART_DENSITY) + reach * 2
  const height = Math.ceil(card.height / ART_DENSITY) + reach * 2
  if (scene.textures.exists(key)) scene.textures.remove(key)
  const canvas = scene.textures.createCanvas(key, width, height)!
  const pixels = canvas.context.createImageData(width, height)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const outX = Math.max(reach - x, x - (width - 1 - reach), 0)
      const outY = Math.max(reach - y, y - (height - 1 - reach), 0)
      const light = Math.max(0, 1 - Math.hypot(outX, outY) / reach)
      const i = (y * width + x) * CHANNELS
      pixels.data.fill(BYTE, i, i + 3)
      pixels.data[i + 3] = Math.round((ditherLevel(light, x, y, levels) / levels) * maxAlpha * BYTE)
    }
  }
  canvas.context.putImageData(pixels, 0, 0)
  canvas.refresh()
  const glow = scene.add
    .image(card.x, card.y, key)
    .setScale(ART_DENSITY)
    .setDepth(BEHIND_CARD)
    .setTint(BIOME_TINT[biome])
  scene.tweens.add({ targets: glow, alpha: 0, duration: fadeMs, ease: 'Quad.easeIn', onComplete: () => glow.destroy() })
  return glow
}

/** Leaves in the drawn biome's colour thrown out from behind the card (#710): they drift up, tumbling, and fade. */
export function burstLeaves(scene: Phaser.Scene, card: Phaser.GameObjects.Image, biome: Biome): void {
  const leaf = leafStrip(scene)
  if (!leaf) return
  const { flyMs, fadeMs, scale } = BIOME_BURST
  for (const { from, to, delayMs } of burstFrom(card, Math.random)) {
    const sprite = scene.add
      .sprite(from.x, from.y, leaf)
      .setDepth(BEHIND_CARD)
      .setScale(scale)
      .setTint(BIOME_TINT[biome])
      .setFlipX(Math.random() < 0.5)
      .play({ key: leaf, startFrame: Math.floor(Math.random() * BIOME_BURST.startFrames) })
    scene.tweens.add({ targets: sprite, x: to.x, delay: delayMs, duration: flyMs, ease: 'Quad.easeOut' })
    scene.tweens.add({ targets: sprite, y: to.y, delay: delayMs, duration: flyMs, ease: 'Cubic.easeOut' })
    scene.tweens.add({
      targets: sprite,
      alpha: 0,
      delay: delayMs + flyMs - fadeMs,
      duration: fadeMs,
      onComplete: () => sprite.destroy(),
    })
  }
}

/**
 * The green leaf's strip (atelier folha-verde) without its colour, made once, so one tint gives it any biome's: its
 * face takes the tint and its outline a dark shade of it. The animation has the texture's key.
 */
function leafStrip(scene: Phaser.Scene): string | undefined {
  const { key, frameRate } = BIOME_BURST
  if (scene.textures.exists(key)) return key
  const source = EFFECT.leafGreen.key
  const names = stripFrameNames(scene, source)
  if (names.length === 0) return undefined
  const image = scene.textures.get(source).getSourceImage() as HTMLImageElement
  const canvas = scene.textures.createCanvas(key, image.width, image.height)!
  canvas.context.drawImage(image, 0, 0)
  const pixels = canvas.context.getImageData(0, 0, image.width, image.height)
  greyLeaf(pixels.data)
  canvas.context.putImageData(pixels, 0, 0)
  canvas.refresh()
  for (const name of names) {
    const { cutX, cutY, cutWidth, cutHeight } = scene.textures.getFrame(source, name)
    canvas.add(name, 0, cutX, cutY, cutWidth, cutHeight)
  }
  scene.anims.create({ key, frames: names.map((frame) => ({ key, frame })), frameRate, repeat: LOOP_FOREVER })
  return key
}
