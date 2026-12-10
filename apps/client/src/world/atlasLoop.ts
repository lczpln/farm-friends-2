import type Phaser from 'phaser'
import { LOOP_FOREVER } from '../entities/asepriteSheet'

const MS_PER_SECOND = 1000

/** What atelier writes on each loop frame of the pieces atlas (style export.loopsInAtlas, round 56). */
interface LoopFrameData {
  duration?: number
}

/**
 * Makes the looping animation `key` from the atlas frames `<key> 0`, `<key> 1`, ... (atelier puts looping piece
 * animations and stacks into the pieces atlas, so swaying trees draw in the same batch as every other piece). Each
 * frame is held for its own duration and stands on its own pivot. Returns the frame count, or 0 when the atlas has none.
 */
export function addAtlasLoop(scene: Phaser.Scene, atlasKey: string, key: string): number {
  const atlas = scene.textures.get(atlasKey)
  const names: string[] = []
  while (atlas.has(`${key} ${names.length}`)) names.push(`${key} ${names.length}`)
  if (!names.length || scene.anims.exists(key)) return names.length
  const durations = names.map((name) => (atlas.get(name).customData as LoopFrameData).duration ?? MS_PER_SECOND)
  // The shortest frame sets the rate; longer frames add their extra time.
  const frameMs = Math.min(...durations)
  scene.anims.create({
    key,
    frames: names.map((frame, n) => ({ key: atlasKey, frame, duration: durations[n]! - frameMs })),
    frameRate: MS_PER_SECOND / frameMs,
    repeat: LOOP_FOREVER,
  })
  return names.length
}
