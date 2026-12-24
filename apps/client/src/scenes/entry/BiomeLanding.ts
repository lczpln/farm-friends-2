import { ART_DENSITY, type Biome } from '@ff2/shared'
import type Phaser from 'phaser'
import { BIOME_BURST, BIOME_TINT, BURST_LEAF, CARD_GLOW, ENTRY_DEPTH } from '../../constants/entry'
import { LOOP_FOREVER } from '../../entities/asepriteSheet'
import { ditherLevel } from '../../ui/levelUp/rayMath'
import { burstFrom, drawLeaf, leafCell } from './biomeLandingArt'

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

/** Leaves in the drawn biome's colour thrown out from behind the card (#710): they fan out, tumbling, sink and fade. */
export function burstLeaves(scene: Phaser.Scene, card: Phaser.GameObjects.Image, biome: Biome): void {
  const strips = BURST_LEAF.lengths.map((length) => leafStrip(scene, length))
  const { riseShare, fadeMs } = BIOME_BURST
  burstFrom(card, Math.random).forEach(({ from, to, fall, delayMs, flyMs }, i) => {
    const strip = strips[i % strips.length]!
    const sprite = scene.add
      .sprite(from.x, from.y, strip)
      .setDepth(BEHIND_CARD)
      .setTint(BIOME_TINT[biome])
      .setFlipX(to.x < from.x)
      .play({ key: strip, startFrame: Math.floor(Math.random() * BURST_LEAF.frames) })
    scene.tweens.add({ targets: sprite, x: to.x, delay: delayMs, duration: flyMs, ease: 'Quad.easeOut' })
    scene.tweens.chain({
      targets: sprite,
      delay: delayMs,
      tweens: [
        { y: to.y, duration: flyMs * riseShare, ease: 'Cubic.easeOut' },
        { y: to.y + fall, duration: flyMs * (1 - riseShare), ease: 'Quad.easeIn' },
      ],
    })
    scene.tweens.add({
      targets: sprite,
      alpha: 0,
      delay: delayMs + flyMs - fadeMs,
      duration: fadeMs,
      onComplete: () => sprite.destroy(),
    })
  })
}

/** The burst's leaf at one size as a strip of its tumble, painted once. Its animation has the texture's key. */
function leafStrip(scene: Phaser.Scene, length: number): string {
  const { frames, frameRate } = BURST_LEAF
  const key = `${BURST_LEAF.key}-${length}`
  if (scene.textures.exists(key)) return key
  const cell = leafCell(length)
  const canvas = scene.textures.createCanvas(key, cell * frames, cell)!
  for (let frame = 0; frame < frames; frame++) {
    const pixels = canvas.context.createImageData(cell, cell)
    drawLeaf(length, frame).forEach((tone, i) => {
      pixels.data.fill(Math.round(tone * BYTE), i * CHANNELS, i * CHANNELS + 3)
      pixels.data[i * CHANNELS + 3] = tone > 0 ? BYTE : 0
    })
    canvas.context.putImageData(pixels, frame * cell, 0)
    canvas.add(frame, 0, frame * cell, 0, cell, cell)
  }
  canvas.refresh()
  const strip = Array.from({ length: frames }, (_, frame) => ({ key, frame }))
  scene.anims.create({ key, frames: strip, frameRate, repeat: LOOP_FOREVER })
  return key
}
