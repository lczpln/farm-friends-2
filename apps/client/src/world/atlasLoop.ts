import type Phaser from 'phaser'
import { LOOP_FOREVER, PLAY_ONCE } from '../entities/asepriteSheet'

const MS_PER_SECOND = 1000

/** What atelier writes on each strip frame of the pieces atlas (style export.loopsInAtlas, rounds 58 and 61). */
interface LoopFrameData {
  duration?: number
  once?: boolean
}

/**
 * Makes the animation `key` from the atlas frames `<key> 0`, `<key> 1`, ... (atelier puts piece animations and stacks
 * into the pieces atlas, so swaying trees draw in the same batch as every other piece). Each frame is held for its own
 * duration and stands on its own pivot; a strip atelier marks `once` (grass bending under a foot) plays once, the rest
 * loop. Returns the frame count, or 0 when the atlas has none.
 */
export function addAtlasLoop(scene: Phaser.Scene, atlasKey: string, key: string): number {
  const atlas = scene.textures.get(atlasKey)
  const names: string[] = []
  while (atlas.has(`${key} ${names.length}`)) names.push(`${key} ${names.length}`)
  if (!names.length || scene.anims.exists(key)) return names.length
  const data = names.map((name) => atlas.get(name).customData as LoopFrameData)
  const durations = data.map((frame) => frame.duration ?? MS_PER_SECOND)
  // Phaser 4 shows a frame for its own `duration` (ms), not the rate's time plus it; the shortest sets the rate.
  const frameMs = Math.min(...durations)
  scene.anims.create({
    key,
    frames: names.map((frame, n) => ({ key: atlasKey, frame, duration: durations[n]! })),
    frameRate: MS_PER_SECOND / frameMs,
    repeat: data[0]?.once ? PLAY_ONCE : LOOP_FOREVER,
  })
  return names.length
}
