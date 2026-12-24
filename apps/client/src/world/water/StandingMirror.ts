import type Phaser from 'phaser'
import { PIECES_ATLAS_KEY } from '../../constants/assets'
import { DEPTH } from '../../constants/depth'
import { PIECE_LOOPS } from '../../constants/motion'
import { MIRROR_FOOT_LINE, MIRRORED_FLAT_PIECES, WATER_MIRROR } from '../../constants/water'
import { pieceNameOf } from '../pieceName'
import { overlaps } from '../viewWindow'
import {
  joinAreas,
  materialOf,
  mirrorAreaOf,
  mirrorPieces,
  type Area,
  type MirrorDrawing,
  type StandingPiece,
} from './mirrorPieces'
import { createPixelReader, DRAWN_ALPHA } from './tilePixels'
import { isWaterAt, type WaterMap } from './waterMap'

type Point = readonly [x: number, y: number]
/** Where a piece touches the ground: the corners round its foot, from the back clockwise (px). */
type Footprint = readonly Point[]

/** A piece as it was last mirrored. */
interface Mirrored {
  look: string
  piece: StandingPiece
  area: Area
}

/**
 * The pieces round the water, mirrored in its map. The banks change as the player plays (a tree felled, a bench
 * moved, a bridge mended), so they are looked over now and then and only what changed is mirrored again.
 */
export class StandingMirror {
  private mirrored = new Map<Phaser.GameObjects.Image, Mirrored>()
  private readonly drawings = new Map<string, MirrorDrawing>()
  private readonly read = createPixelReader()

  constructor(private readonly water: WaterMap) {}

  /** Mirrors what stands there now; true when the map changed. */
  update(pieces: readonly Phaser.GameObjects.Image[]): boolean {
    const before = this.mirrored
    const now = new Map<Phaser.GameObjects.Image, Mirrored>()
    let changed: Area | undefined
    for (const image of pieces) {
      const look = lookOf(image)
      const known = before.get(image)
      const next = known?.look === look ? known : this.standing(image, look)
      if (!next) continue
      now.set(image, next)
      if (next === known) continue
      changed = joinAreas(changed, next.area)
      if (known) changed = joinAreas(changed, known.area)
    }
    for (const [image, gone] of before) if (!now.has(image)) changed = joinAreas(changed, gone.area)
    this.mirrored = now
    if (!changed) return false
    const touched = changed
    const redone = [...now.values()].filter(({ area }) => overlaps(area, touched)).map(({ piece }) => piece)
    mirrorPieces(this.water, redone, touched)
    return true
  }

  /** The piece as the mirror needs it; undefined when its mirror falls on no water. */
  private standing(image: Phaser.GameObjects.Image, look: string): Mirrored | undefined {
    const { frame } = image
    const pivotX = Math.round(image.originX * frame.realWidth) - frame.x
    const pivotY = Math.round(image.originY * frame.realHeight) - frame.y
    const place = { left: Math.round(image.x) - pivotX, top: Math.round(image.y) - pivotY }
    const size = { width: frame.cutWidth, height: frame.cutHeight }
    if (!overlaps(this.water, mirrorAreaOf({ drawing: { ...size, kinds: new Uint8Array() }, ...place }))) return
    const piece: StandingPiece = {
      ...place,
      drawing: this.drawingOf(frame),
      flipX: image.flipX,
      footAt: footLineOf(footprintOf(image), pieceNameOf(image), pivotX, pivotY),
      dropPx: this.standsInWater(image) ? 0 : WATER_MIRROR.bankDropPx * 2,
      footY: image.y,
    }
    return { look, piece, area: mirrorAreaOf(piece) }
  }

  /** Reeds grow in the water itself; a bridge's foot line already says where it meets it. */
  private standsInWater(image: Phaser.GameObjects.Image): boolean {
    return !MIRROR_FOOT_LINE[pieceNameOf(image)] && isWaterAt(this.water, image.x, image.y)
  }

  private drawingOf(frame: Phaser.Textures.Frame): MirrorDrawing {
    const known = this.drawings.get(frame.name)
    if (known) return known
    const { cutX, cutY, cutWidth: width, cutHeight: height } = frame
    const px = this.read(frame.source.image as CanvasImageSource, cutX, cutY, width, height)
    const kinds = new Uint8Array(width * height)
    for (let i = 0; i < kinds.length; i++)
      if (px[i * 4 + 3]! >= DRAWN_ALPHA) kinds[i] = materialOf(px[i * 4]!, px[i * 4 + 1]!)
    const drawing = { width, height, kinds }
    this.drawings.set(frame.name, drawing)
    return drawing
  }
}

/** Whether something in the scene is a piece that stands on the map (or a bridge over the water). */
export function isStandingPiece(child: Phaser.GameObjects.GameObject): child is Phaser.GameObjects.Image {
  const image = child as Phaser.GameObjects.Image
  // Only a piece carries a name: crops and the copies made for a rim or a fall do not.
  if (image.texture?.key !== PIECES_ATLAS_KEY || !image.name || !image.visible) return false
  if (MIRRORED_FLAT_PIECES.has(image.name)) return true
  return image.depth >= DEPTH.worldSprites && image.depth < DEPTH.farmerGhost
}

/** Two pieces with the same look have the same mirror. A piece swaying in the wind keeps the one it was given. */
function lookOf(image: Phaser.GameObjects.Image): string {
  const name = pieceNameOf(image)
  const drawn = PIECE_LOOPS[name] ? name : image.frame.name
  return `${drawn}|${Math.round(image.x)}|${Math.round(image.y)}|${image.flipX}`
}

/** Atelier writes the footprint in the still frame's atlas entry; a loop's own frames carry none. */
function footprintOf(image: Phaser.GameObjects.Image): Footprint {
  const name = pieceNameOf(image)
  if (!image.texture.has(name)) return []
  const { footprint } = image.texture.get(name).customData as { footprint?: { points: Footprint } }
  return footprint?.points ?? []
}

/** The frame's row (px) where the piece meets the ground at each of its columns. */
function footLineOf(footprint: Footprint, name: string, pivotX: number, pivotY: number): (column: number) => number {
  const line = MIRROR_FOOT_LINE[name]
  if (line) return (column) => line.y + (column - line.x) * line.slope
  const [, right, front, left] = footprint
  if (!right || !front || !left) return () => pivotY
  return (column) => {
    const x = column - pivotX
    if (x <= left[0]) return pivotY + left[1]
    if (x >= right[0]) return pivotY + right[1]
    return pivotY + (x < front[0] ? heightBetween(left, front, x) : heightBetween(front, right, x))
  }
}

function heightBetween(a: Point, b: Point, x: number): number {
  return b[0] === a[0] ? a[1] : a[1] + ((b[1] - a[1]) * (x - a[0])) / (b[0] - a[0])
}
