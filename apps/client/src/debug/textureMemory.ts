import Phaser from 'phaser'
import { BAKED_CHARACTER_PREFIX, CHARACTER_KEY_PREFIX } from '../constants/character'
import { BYTES_PER_MB } from './PerfProbe'

const BYTES_PER_PIXEL = 4

/** Video memory the game's textures take now (decoded RGBA, whatever the file's compression), and its sheets. */
export function textureMemory(game: Phaser.Game): { mb: number; characterSheets: number; bakedPaperdolls: number } {
  let bytes = 0
  let characterSheets = 0
  let bakedPaperdolls = 0
  for (const key of game.textures.getTextureKeys()) {
    const texture = game.textures.get(key)
    for (const source of texture.source) bytes += source.width * source.height * BYTES_PER_PIXEL
    if (key.startsWith(CHARACTER_KEY_PREFIX)) characterSheets++
    if (key.startsWith(BAKED_CHARACTER_PREFIX)) bakedPaperdolls++
  }
  return { mb: bytes / BYTES_PER_MB, characterSheets, bakedPaperdolls }
}

const peaks = new WeakMap<Phaser.Game, { mb: number }>()

/**
 * The most texture memory held at once since the last reset, measured each time a texture is added: a map trip's
 * peak is what makes a phone's tab crash (the village's NPCs once held 1.1 GB while dressing, Lucas 2026-12-12).
 */
export function texturePeak(game: Phaser.Game): { read: () => number; reset: () => void } {
  let peak = peaks.get(game)
  if (!peak) {
    const tracked = { mb: textureMemory(game).mb }
    game.textures.on(Phaser.Textures.Events.ADD, () => {
      tracked.mb = Math.max(tracked.mb, textureMemory(game).mb)
    })
    peaks.set(game, tracked)
    peak = tracked
  }
  const held = peak
  return {
    read: () => held.mb,
    reset: () => {
      held.mb = textureMemory(game).mb
    },
  }
}
