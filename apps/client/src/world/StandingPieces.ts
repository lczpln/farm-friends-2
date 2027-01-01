import {
  atDensity,
  FARM_PIECE,
  FOOTPRINT_HALF_SIZE_TILES,
  vec2,
  worldToTile,
  type MapPiece,
  type Vec2,
} from '@ff2/shared'
import type Phaser from 'phaser'
import { BRIDGE_PIECES, DEPTH, FLAT_PIECES } from '../constants/depth'
import { FARMER_BODY_HEIGHT_PX, FARMER_BODY_WIDTH_PX } from '../constants/render'
import { depthOfPiece, pieceSortY } from './depth'
import { baseOf, depthBetween, standingDepths, type Base, type Neighbour, type Standing } from './standingOrder'

type Image = Phaser.GameObjects.Image

/** A piece's picture in the order, and how it was last seen there: at any other `depth`, it is carried or in the air. */
interface Stood extends Neighbour {
  wanted: number
  /** The depth of the world's y 0 on its ground: a room's pieces never mix with the yard's. */
  floor: number
  wasVisible: boolean
}

/** A piece in its place, as who walks by finds it. */
interface Placed {
  image: Image
  stood: Stood
  picture: Standing['picture']
}

/** How far past its picture a piece still counts as over its neighbour: the wind leans it and a landing lifts it. */
const REACH_PX = atDensity(8)
/** Who walks by looks only at the pieces of the strips of ground they are over, each this wide (world px). */
const STRIP_PX = atDensity(128)
/** What changed by a tap or an answer is in order before the scene's own frame, what that frame changed right after it. */
const MOMENTS = ['preupdate', 'postupdate'] as const

const scenes = new WeakMap<Phaser.Scene, StandingPieces>()

/**
 * Stands a piece's picture on its ground: the one way a map piece gets its depth, on every map and in the rooms. Who
 * draws in front of whom is worked out by where the bases are (`standingDepths`), only when something came, went or moved.
 */
export function standPiece(image: Image, piece: MapPiece, floor: number = DEPTH.worldSprites): void {
  if (isOrdered(piece)) standBase(image, baseOf(piece.footprint), floor + pieceSortY(piece), floor)
  else layPiece(image, depthOfPiece(piece))
}

/** Stands a picture that is no map piece (a crop) on the ground it covers, among the pieces. */
export function standBase(image: Image, base: Base, wanted: number, floor: number = DEPTH.worldSprites): void {
  const pieces = scenes.get(image.scene) ?? new StandingPieces(image.scene)
  pieces.stand(image, base, wanted, floor)
}

/** Gives a piece's picture a depth of its own, out of the order: the boards and walls of a room. */
export function layPiece(image: Image, depth: number): void {
  scenes.get(image.scene)?.leave(image)
  image.setDepth(depth)
}

/**
 * The depth of somebody whose feet are at a point of the world (px): by their feet, and in the order of the pieces they
 * pass, whatever depth a neighbour gave those. Ask it each frame, as they walk.
 */
export function depthAmong(scene: Phaser.Scene, { x, y }: Vec2, floor: number = DEPTH.worldSprites): number {
  return scenes.get(scene)?.depthOf(x, y, floor) ?? floor + y
}

/**
 * Whether a piece has neighbours to be ordered with. One without a base sorts by its foot, and so does the farm's gate,
 * which has free ground all round it and its decorations tied right in front.
 */
function isOrdered({ piece, footprint }: MapPiece): boolean {
  return footprint.length > 0 && !FLAT_PIECES.has(piece) && !BRIDGE_PIECES.has(piece) && piece !== FARM_PIECE.gate
}

/** The pieces that stand in a scene, each drawn in its order among the others. */
class StandingPieces {
  private readonly stood = new Map<Image, Stood>()
  /** The pieces in their places, by the strips of the world their pictures are over. */
  private readonly strips = new Map<number, Placed[]>()
  private isStale = false
  /** Used again for everybody, every frame: whom a figure passes, and where its feet are. */
  private readonly passed: Stood[] = []
  private readonly foot = vec2()

  constructor(scene: Phaser.Scene) {
    scenes.set(scene, this)
    for (const moment of MOMENTS) scene.events.on(moment, this.settle)
    scene.events.once('shutdown', () => {
      for (const moment of MOMENTS) scene.events.off(moment, this.settle)
      scenes.delete(scene)
    })
  }

  stand(image: Image, base: Base, wanted: number, floor: number): void {
    if (!this.stood.has(image)) image.once('destroy', () => this.leave(image))
    image.setDepth(wanted)
    this.stood.set(image, { base, depth: image.depth, wanted, floor, wasVisible: image.visible })
    this.isStale = true
  }

  leave(image: Image): void {
    if (this.stood.delete(image)) this.isStale = true
  }

  depthOf(x: number, y: number, floor: number): number {
    const { x: u, y: v } = worldToTile(x, y, this.foot)
    const half = FOOTPRINT_HALF_SIZE_TILES
    this.findPassed(x, y, floor)
    return depthBetween({ u0: u - half, v0: v - half, u1: u + half, v1: v + half }, floor + y, this.passed)
  }

  /** Finds the pieces whose pictures somebody with their feet at a point is over. */
  private findPassed(x: number, y: number, floor: number): void {
    this.passed.length = 0
    const left = x - FARMER_BODY_WIDTH_PX / 2
    const right = x + FARMER_BODY_WIDTH_PX / 2
    for (let strip = stripAt(left); strip <= stripAt(right); strip++) {
      for (const { image, stood, picture } of this.strips.get(strip) ?? []) {
        if (stood.floor !== floor || picture.left >= right || picture.right <= left) continue
        if (picture.top >= y || picture.bottom <= y - FARMER_BODY_HEIGHT_PX) continue
        if (isInPlace(image, stood)) this.passed.push(stood)
      }
    }
  }

  /** Puts the pieces in order again. What hides, shows or is picked up needs to tell nobody. */
  private readonly settle = (): void => {
    for (const [image, piece] of this.stood) {
      if (image.visible === piece.wasVisible) continue
      piece.wasVisible = image.visible
      this.isStale = true
    }
    if (!this.isStale) return
    this.isStale = false
    const placed: Placed[] = []
    for (const [image, stood] of this.stood)
      if (isInPlace(image, stood)) placed.push({ image, stood, picture: pictureOf(image) })
    for (const floor of new Set(placed.map(({ stood }) => stood.floor)))
      order(placed.filter(({ stood }) => stood.floor === floor))
    this.layStrips(placed)
  }

  private layStrips(placed: readonly Placed[]): void {
    this.strips.clear()
    for (const piece of placed) {
      for (let strip = stripAt(piece.picture.left); strip <= stripAt(piece.picture.right); strip++) {
        const over = this.strips.get(strip)
        if (over) over.push(piece)
        else this.strips.set(strip, [piece])
      }
    }
  }
}

const stripAt = (x: number): number => Math.floor(x / STRIP_PX)

const isInPlace = (image: Image, { depth }: Stood): boolean =>
  image.visible && image.depth === depth && !image.parentContainer

function order(pieces: readonly Placed[]): void {
  const depths = standingDepths(
    pieces.map(({ stood: { base, wanted }, picture }): Standing => ({ base, wanted, picture })),
  )
  pieces.forEach(({ image, stood }, i) => {
    // Every depth set, even the same one, has the engine sort the whole scene again.
    if (image.depth !== depths[i]) image.setDepth(depths[i]!)
    stood.depth = image.depth
  })
}

/** The box a piece's picture may fill, at its own size however a feel stretches it now. */
function pictureOf({ x, y, displayOriginX, displayOriginY, width, height }: Image): Standing['picture'] {
  const left = x - displayOriginX - REACH_PX
  const top = y - displayOriginY - REACH_PX
  return { left, top, right: left + width + 2 * REACH_PX, bottom: top + height + 2 * REACH_PX }
}
