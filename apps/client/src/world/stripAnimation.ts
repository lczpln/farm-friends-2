import type Phaser from 'phaser'

const MS_PER_SECOND = 1000
/** Phaser's `repeat` for a loop that never ends. */
export const LOOP_FOREVER = -1

/** The part of an atelier strip's Aseprite sheet (hash format) a strip animation needs. */
interface StripSheet {
  frames: Record<string, { frame: { w: number; h: number }; duration: number }>
  meta: { pivot?: { x: number; y: number } }
}

/** A loaded strip: its frame count and, when atelier wrote one, its pivot as a share of the frame (a sprite origin). */
export interface StripInfo {
  frames: number
  origin: { x: number; y: number } | undefined
}

/**
 * Makes one animation of an atelier strip (an effect, a stack, a piece animation), named by its texture key: frames in
 * the sheet's order (atelier names them `<tag> <n>`, which Phaser's createFromAseprite cannot read), each held for its
 * own duration. Returns undefined when the strip was not loaded.
 */
export function addStripAnimation(scene: Phaser.Scene, key: string, repeat: number): StripInfo | undefined {
  const sheet = scene.cache.json.get(key) as StripSheet | undefined
  if (!sheet || !scene.textures.exists(key)) return undefined
  const names = Object.keys(sheet.frames)
  if (!scene.anims.exists(key)) {
    // The shortest frame sets the rate; longer frames add their extra time.
    const frameMs = Math.min(...names.map((name) => sheet.frames[name]!.duration))
    scene.anims.create({
      key,
      frames: names.map((frame) => ({ key, frame, duration: sheet.frames[frame]!.duration - frameMs })),
      frameRate: MS_PER_SECOND / frameMs,
      repeat,
    })
  }
  const first = sheet.frames[names[0]!]!.frame
  const pivot = sheet.meta.pivot
  return { frames: names.length, origin: pivot ? { x: pivot.x / first.w, y: pivot.y / first.h } : undefined }
}
