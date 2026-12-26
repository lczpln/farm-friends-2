import type Phaser from 'phaser'

const MS_PER_SECOND = 1000
/** Phaser's `repeat` for a loop that never ends. */
export const LOOP_FOREVER = -1
export const PLAY_ONCE = 0

/** One frame of an Aseprite sheet (hash format), trimmed or untrimmed. */
export interface AsepriteFrame {
  frame: { x: number; y: number; w: number; h: number }
  trimmed?: boolean
  spriteSourceSize?: { x: number; y: number; w: number; h: number }
  sourceSize?: { w: number; h: number }
  duration: number
}

/** The part of an Aseprite sheet (hash format) the game needs. */
export interface AsepriteSheet {
  frames: Record<string, AsepriteFrame>
  meta: {
    size: { w: number; h: number }
    /** The foot in every frame (art px from the frame's top left). */
    pivot?: { x: number; y: number }
    frameTags: { name: string; from: number; to: number; direction?: string; repeat?: string }[]
    /** Where each held piece's hand and anchors are, per frame (frame counted in the whole sheet, art px of the frame). */
    points?: SheetPoint[]
    events?: SheetEvent[]
  }
}

/** A moment of a cycle (atelier `meta.events`): `frame` counted in the whole sheet. */
export interface SheetEvent {
  tag: string
  frame: number
  name: string
}

/** A point of a frame (atelier `meta.points`): a held piece's hand or one of its anchors, like `regador.bico`. */
export interface SheetPoint {
  frame: number
  name: string
  x: number
  y: number
  front: boolean
}

/**
 * Gives the sprite the sheet's tags as animations. Built here rather than with Phaser's createFromAseprite, which
 * expects frames named by their number; atelier names them `<tag> <n>`, so the frames are taken in the sheet's order.
 * Each frame keeps its own duration (work cycles hold the blow longer than the wind-up). Every tag loops. `orderOf`
 * gives a tag whose drawings are shown in another order, by their place in it: each place keeps its time.
 */
export function addSheetAnimations(
  sprite: Phaser.GameObjects.Sprite,
  textureKey: string,
  sheet: AsepriteSheet,
  orderOf: (tag: string) => readonly number[] | undefined = () => undefined,
): void {
  const names = Object.keys(sheet.frames)
  for (const tag of sheet.meta.frameTags) {
    // A new look replaces the tag's frames: the sprite keeps one animation per tag name.
    sprite.anims.remove(tag.name)
    const frames = names.slice(tag.from, tag.to + 1)
    // Phaser 4 shows a frame for its own `duration` (ms), not the rate's time plus it; the shortest sets the rate.
    const frameMs = Math.min(...frames.map((frame) => sheet.frames[frame]!.duration))
    const order = orderOf(tag.name)
    sprite.anims.create({
      key: tag.name,
      frames: frames.map((frame, place) => ({
        key: textureKey,
        frame: order ? frames[order[place]!]! : frame,
        duration: sheet.frames[frame]!.duration,
      })),
      frameRate: MS_PER_SECOND / frameMs,
      repeat: LOOP_FOREVER,
    })
  }
}

/** A loaded strip: its frame count. */
export interface StripInfo {
  frames: number
}

/**
 * An effect's strip (atelier `efeitos/<id>`: one tag, frames in the sheet's order) as one scene animation under its
 * texture key, each frame held for its own duration; played once unless `repeat` says otherwise (LOOP_FOREVER for
 * the stream's glints). Undefined when the sheet is not loaded.
 */
export function addStripAnimation(scene: Phaser.Scene, key: string, repeat = PLAY_ONCE): StripInfo | undefined {
  const sheet = scene.cache.json.get(key) as { frames: Record<string, { duration: number }> } | undefined
  if (!sheet) return undefined
  const names = Object.keys(sheet.frames)
  if (!scene.anims.exists(key)) {
    // Phaser 4 shows a frame for its own `duration` (ms), not the rate's time plus it; the shortest sets the rate.
    const frameMs = Math.min(...names.map((name) => sheet.frames[name]!.duration))
    scene.anims.create({
      key,
      frames: names.map((frame) => ({ key, frame, duration: sheet.frames[frame]!.duration })),
      frameRate: MS_PER_SECOND / frameMs,
      repeat,
    })
  }
  return { frames: names.length }
}

/**
 * The frame names of an effect's strip in the sheet's order, for strips whose frames are looks rather than time (a
 * raindrop's lengths, a puddle drying, #304). Empty when the sheet or its texture is not loaded.
 */
export function stripFrameNames(scene: Phaser.Scene, key: string): string[] {
  const sheet = scene.cache.json.get(key) as { frames: Record<string, unknown> } | undefined
  if (!sheet || !scene.textures.exists(key)) return []
  return Object.keys(sheet.frames)
}
