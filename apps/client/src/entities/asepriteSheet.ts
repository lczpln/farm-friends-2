import type Phaser from 'phaser'

const MS_PER_SECOND = 1000
const LOOP_FOREVER = -1

/** The part of an Aseprite sheet (hash format) the game needs. */
export interface AsepriteSheet {
  frames: Record<string, { frame: { x: number; y: number; w: number; h: number }; duration: number }>
  meta: {
    size: { w: number; h: number }
    /** The foot in every frame (art px from the frame's top left). */
    pivot?: { x: number; y: number }
    frameTags: { name: string; from: number; to: number; direction?: string; repeat?: string }[]
    /** Where each held piece's hand and anchors are, per frame (frame counted in the whole sheet, art px of the frame). */
    points?: SheetPoint[]
  }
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
 * Each frame keeps its own duration (work cycles hold the blow longer than the wind-up). Every tag loops.
 */
export function addSheetAnimations(sprite: Phaser.GameObjects.Sprite, textureKey: string, sheet: AsepriteSheet): void {
  const names = Object.keys(sheet.frames)
  for (const tag of sheet.meta.frameTags) {
    // A new look replaces the tag's frames: the sprite keeps one animation per tag name.
    sprite.anims.remove(tag.name)
    const frames = names.slice(tag.from, tag.to + 1)
    // The shortest frame sets the rate; longer frames add their extra time.
    const frameMs = Math.min(...frames.map((frame) => sheet.frames[frame]!.duration))
    sprite.anims.create({
      key: tag.name,
      frames: frames.map((frame) => ({
        key: textureKey,
        frame,
        duration: sheet.frames[frame]!.duration - frameMs,
      })),
      frameRate: MS_PER_SECOND / frameMs,
      repeat: LOOP_FOREVER,
    })
  }
}
