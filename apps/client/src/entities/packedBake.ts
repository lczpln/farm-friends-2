import type { AsepriteFrame, AsepriteSheet } from './asepriteSheet'

const MAX_BAKED_WIDTH = 2048
const PACK_ASPECT_SLACK = 1.15
/**
 * Empty art px round every frame. A sprite drawn at a broken scale (a room shrunk to fit a phone) samples just past its
 * frame's edge: with the frames side by side it showed its neighbour's outline as a loose line beside the character.
 */
export const BAKED_FRAME_GAP_PX = 1

/** One frame's placement inside a trimmed, shelf-packed baked look texture. */
export interface BakedFrameSlot {
  name: string
  /** Destination rectangle inside the baked DynamicTexture. */
  x: number
  y: number
  /** Union bounding box across all worn layers, in untrimmed frameArt coordinates. */
  trimX: number
  trimY: number
  w: number
  h: number
  /** Untrimmed frame size (frameArt). */
  sourceW: number
  sourceH: number
}

export interface PackedBakePlan {
  width: number
  height: number
  slots: readonly BakedFrameSlot[]
}

/** Whether any layer sheet has trimmed frames (so baking must compose frame by frame). */
export function isTrimmedSheet(sheet: AsepriteSheet): boolean {
  for (const entry of Object.values(sheet.frames)) {
    if (entry.trimmed) return true
  }
  return false
}

/** Whether a layer frame carries visible pixels (empty trimmed frames have 0x0 spriteSourceSize). */
export function frameHasPixels(entry: AsepriteFrame | undefined): boolean {
  if (!entry) return false
  if (entry.trimmed && entry.spriteSourceSize) {
    return entry.spriteSourceSize.w > 0 && entry.spriteSourceSize.h > 0
  }
  return entry.frame.w > 0 && entry.frame.h > 0
}

/**
 * Computes the union bounding box across `layerSheets` for each frame of `targetSheet`, then shelf-packs those
 * tight rectangles into a compact baked texture layout.
 */
export function planPackedBake(
  targetSheet: AsepriteSheet,
  layerSheets: readonly AsepriteSheet[],
  frameArt: readonly [number, number],
): PackedBakePlan {
  const [defaultW, defaultH] = frameArt
  const frameNames = Object.keys(targetSheet.frames)
  const unions: {
    name: string
    trimX: number
    trimY: number
    w: number
    h: number
    sourceW: number
    sourceH: number
  }[] = []

  for (const name of frameNames) {
    let minX = Number.POSITIVE_INFINITY
    let minY = Number.POSITIVE_INFINITY
    let maxX = 0
    let maxY = 0
    let sourceW = defaultW
    let sourceH = defaultH

    for (const layer of layerSheets) {
      const entry = layer.frames[name]
      if (!entry) continue
      if (entry.sourceSize) {
        sourceW = entry.sourceSize.w
        sourceH = entry.sourceSize.h
      }
      if (!frameHasPixels(entry)) continue
      const sx = entry.trimmed && entry.spriteSourceSize ? entry.spriteSourceSize.x : 0
      const sy = entry.trimmed && entry.spriteSourceSize ? entry.spriteSourceSize.y : 0
      const sw = entry.trimmed && entry.spriteSourceSize ? entry.spriteSourceSize.w : entry.frame.w
      const sh = entry.trimmed && entry.spriteSourceSize ? entry.spriteSourceSize.h : entry.frame.h
      if (sx < minX) minX = sx
      if (sy < minY) minY = sy
      if (sx + sw > maxX) maxX = sx + sw
      if (sy + sh > maxY) maxY = sy + sh
    }

    if (minX === Number.POSITIVE_INFINITY) {
      unions.push({ name, trimX: 0, trimY: 0, w: 1, h: 1, sourceW, sourceH })
    } else {
      unions.push({ name, trimX: minX, trimY: minY, w: maxX - minX, h: maxY - minY, sourceW, sourceH })
    }
  }

  let totalArea = 0
  let widest = 1
  for (const u of unions) {
    totalArea += (u.w + BAKED_FRAME_GAP_PX) * (u.h + BAKED_FRAME_GAP_PX)
    if (u.w > widest) widest = u.w
  }
  const narrowest = widest + 2 * BAKED_FRAME_GAP_PX
  const targetWidth = Math.min(
    MAX_BAKED_WIDTH,
    Math.max(narrowest, Math.ceil(Math.sqrt(totalArea * PACK_ASPECT_SLACK))),
  )
  const order = [...unions].sort((a, b) => b.h - a.h || b.w - a.w)

  const shelves: { y: number; height: number; x: number }[] = []
  let nextY = BAKED_FRAME_GAP_PX
  let width = 1
  let height = 1
  const placed = new Map<string, { x: number; y: number }>()

  for (const u of order) {
    let chosen: { y: number; height: number; x: number } | undefined
    for (const shelf of shelves) {
      if (u.h <= shelf.height && shelf.x + u.w + BAKED_FRAME_GAP_PX <= targetWidth) {
        chosen = shelf
        break
      }
    }
    if (!chosen) {
      chosen = { y: nextY, height: u.h, x: BAKED_FRAME_GAP_PX }
      shelves.push(chosen)
      nextY += u.h + BAKED_FRAME_GAP_PX
    }
    placed.set(u.name, { x: chosen.x, y: chosen.y })
    chosen.x += u.w + BAKED_FRAME_GAP_PX
    width = Math.max(width, chosen.x)
    height = Math.max(height, chosen.y + u.h + BAKED_FRAME_GAP_PX)
  }

  const slots: BakedFrameSlot[] = unions.map((u) => {
    const pos = placed.get(u.name)!
    return { ...u, x: pos.x, y: pos.y }
  })

  return { width, height, slots }
}
