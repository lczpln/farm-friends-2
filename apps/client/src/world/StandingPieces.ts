import { atDensity, FARM_PIECE, type MapPiece } from '@ff2/shared'
import type Phaser from 'phaser'
import { BRIDGE_PIECES, DEPTH, FLAT_PIECES } from '../constants/depth'
import { depthOfPiece, pieceSortY } from './depth'
import { baseOf, standingDepths, type Base, type Standing } from './standingOrder'

type Image = Phaser.GameObjects.Image

/** A piece's picture in the order, and how it was last seen there. */
interface Stood {
  base: Base
  wanted: number
  /** The depth of the world's y 0 on its ground: a room's pieces never mix with the yard's. */
  floor: number
  /** The depth the order gave it: with any other, somebody carries it or has it in the air. */
  drawn: number
  wasVisible: boolean
}

/** How far past its picture a piece still counts as over its neighbour: the wind leans it and a landing lifts it. */
const REACH_PX = atDensity(8)
/** What changed by a tap or an answer is in order before the scene's own frame, what that frame changed right after it. */
const MOMENTS = ['preupdate', 'postupdate'] as const

const scenes = new WeakMap<Phaser.Scene, StandingPieces>()

/**
 * Stands a piece's picture on its ground: the one way a map piece gets its depth, on every map and in the rooms. Who
 * draws in front of whom is worked out by where the bases are (`standingDepths`), only when something came, went or moved.
 */
export function standPiece(image: Image, piece: MapPiece, floor: number = DEPTH.worldSprites): void {
  const pieces = scenes.get(image.scene) ?? new StandingPieces(image.scene)
  if (isOrdered(piece)) pieces.stand(image, baseOf(piece.footprint), floor + pieceSortY(piece), floor)
  else {
    pieces.leave(image)
    image.setDepth(depthOfPiece(piece))
  }
}

/** Gives a piece's picture a depth of its own, out of the order: the boards and walls of a room. */
export function layPiece(image: Image, depth: number): void {
  scenes.get(image.scene)?.leave(image)
  image.setDepth(depth)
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
  private isStale = false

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
    this.stood.set(image, { base, wanted, floor, drawn: image.depth, wasVisible: image.visible })
    this.isStale = true
  }

  leave(image: Image): void {
    if (this.stood.delete(image)) this.isStale = true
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
    const inPlace = [...this.stood].filter(([image, { drawn }]) => isInPlace(image, drawn))
    const floors = new Set(inPlace.map(([, { floor }]) => floor))
    for (const on of floors) order(inPlace.filter(([, { floor }]) => floor === on))
  }
}

const isInPlace = (image: Image, drawn: number): boolean =>
  image.visible && image.depth === drawn && !image.parentContainer

function order(pieces: readonly (readonly [Image, Stood])[]): void {
  const depths = standingDepths(
    pieces.map(([image, { base, wanted }]): Standing => ({ base, wanted, picture: pictureOf(image) })),
  )
  pieces.forEach(([image, piece], i) => {
    // Every depth set, even the same one, has the engine sort the whole scene again.
    if (image.depth !== depths[i]) image.setDepth(depths[i]!)
    piece.drawn = image.depth
  })
}

/** The box a piece's picture may fill, at its own size however a feel stretches it now. */
function pictureOf({ x, y, displayOriginX, displayOriginY, width, height }: Image): Standing['picture'] {
  const left = x - displayOriginX - REACH_PX
  const top = y - displayOriginY - REACH_PX
  return { left, top, right: left + width + 2 * REACH_PX, bottom: top + height + 2 * REACH_PX }
}
