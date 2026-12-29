import type Phaser from 'phaser'
import { type Vec2 } from '@ff2/shared'
import { PIECES_ATLAS_KEY } from '../../constants/assets'
import { LIGHT_MAP_DEPTH } from '../../constants/lighting'

export type Image = Phaser.GameObjects.Image
export const clamp = (x: number) => Math.min(1, Math.max(0, x))
export const aboveLight = LIGHT_MAP_DEPTH + 15

/** Names in Atelier's pieces atlas. The painted and lit packs share the same cells. */
export function pose(image: Image, frame: string) {
  const name = 'brejo-' + frame
  if (image.frame.name !== name) image.setFrame(name).setOrigin(0.5)
  return image
}

export function sprite(scene: Phaser.Scene, name: string, p: Vec2, depth: number) {
  return scene.add
    .image(Math.round(p.x), Math.round(p.y), PIECES_ATLAS_KEY, 'brejo-' + name)
    .setOrigin(0.5)
    .setDepth(depth)
}

/** Keep the source pixels stationary. Only change how much of the picture lies above the waterline. */
export function showRows(image: Image, from: number, to: number) {
  const height = image.height
  const start = Math.max(0, Math.round(from))
  const end = Math.min(height, Math.round(to))
  image.setVisible(start < end)
  if (start >= end) return
  if (start === 0 && end === height) {
    if (image.isCropped) image.setCrop()
  } else image.setCrop(0, start, image.width, end - start)
}

const RINGS = ['onda', 'onda-2', 'onda-3'] as const
const SPLASH = ['respingo', 'respingo-2', ...RINGS] as const
const FOAM = ['espuma', 'espuma-2', 'espuma-3', 'espuma-2'] as const

/** A frame animates at its own native size, anchored to the water surface. */
export function ripple(image: Image, x: number, y: number, t: number, splash = false) {
  image.setVisible(t >= 0 && t < 1)
  if (!image.visible) return
  const frames = splash ? SPLASH : RINGS
  pose(image, frames[Math.floor(t * frames.length)]!)
    .setPosition(Math.round(x), Math.round(y))
    .setAlpha(clamp((1 - t) * 1.8) * (splash ? 1 : 0.63))
}

export function crest(image: Image, x: number, y: number, time: number) {
  pose(image, FOAM[Math.floor(time / 140) % FOAM.length]!).setPosition(Math.round(x), Math.round(y))
}
