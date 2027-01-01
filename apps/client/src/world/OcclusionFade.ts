import { atDensity } from '@ff2/shared'
import type Phaser from 'phaser'
import {
  FARMER_BODY_HEIGHT_PX,
  FARMER_BODY_WIDTH_PX,
  FOLIAGE_PIECES,
  OCCLUDED_ALPHA,
  OCCLUDED_FOLIAGE_ALPHA,
  OCCLUDER_MIN_HEIGHT_PX,
  OCCLUSION_FADE_MS,
  OCCLUSION_HIDE_AFTER_MS,
  OCCLUSION_SHOW_AFTER_MS,
  REVEALING_ALPHA,
} from '../constants/render'
import type { Stand } from '../horses/Saddle'
import { sortYOfDepth } from './depth'
import type { OcclusionCutout } from './OcclusionCutout'
import { pieceNameOf } from './pieceName'

/** A box in world px. */
export interface Box {
  x: number
  y: number
  width: number
  height: number
}

/** Whether a piece (its picture's box and depth) hides a farmer whose body is `body` and who draws at `farmerDepth`. */
export function hidesFarmer(piece: Box, pieceDepth: number, body: Box, farmerDepth: number): boolean {
  return pieceDepth > farmerDepth && boxesOverlap(piece, body)
}

function boxesOverlap(a: Box, b: Box): boolean {
  return a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height
}

/** How see-through a piece gets while it hides the farmer. */
export function occludedAlphaOf(piece: string): number {
  return FOLIAGE_PIECES.has(piece) ? OCCLUDED_FOLIAGE_ALPHA : OCCLUDED_ALPHA
}

/** The alpha one frame later, moving toward `target` so a full fade to `faded` takes OCCLUSION_FADE_MS. */
export function fadeToward(alpha: number, target: number, deltaMs: number, faded = OCCLUDED_ALPHA): number {
  const step = ((1 - faded) * deltaMs) / OCCLUSION_FADE_MS
  return alpha < target ? Math.min(target, alpha + step) : Math.max(target, alpha - step)
}

/** Heights on the farmer's body, as shares of its height above the foot, that a piece must cover to hide them. */
const BODY_PROBES = [0.2, 0.5, 0.8] as const

/** Where a small thing on the ground is looked for under a crown: its middle and both ends (world px from its middle). */
const REVEAL_PROBES_PX = [0, atDensity(-6), atDensity(6)] as const

/** Where `clearShare` looks for a piece in front: on so many rings, at these points of each (a circle of radius 1). */
const CLEAR_RINGS = 10
const PROBES_PER_RING = 16
const RING_PROBES = Array.from({ length: PROBES_PER_RING }, (_, i) => {
  const angle = (i / PROBES_PER_RING) * Math.PI * 2
  return { x: Math.cos(angle), y: Math.sin(angle) }
})

/** Whether a piece's picture has an opaque pixel at (x, y), world px. */
export type CoversPoint = (image: Phaser.GameObjects.Image, x: number, y: number) => boolean

interface Occluder {
  image: Phaser.GameObjects.Image
  box: Box
  faded: number
  /** Whether the picture covers the farmer right now. */
  covering: boolean
  /** Whether the piece is faded (or fading): follows `covering` only after it held for a while, so edges don't flicker. */
  hiding: boolean
  /** How long `covering` has disagreed with `hiding`. */
  pendingMs: number
  /** A tree on its way down (`falling`): it moves every frame and is forgotten once it has uncovered the farmer. */
  isFalling?: boolean
  /** How much longer the piece stays see-through for what it covers on the ground (`reveal`); undefined = no more. */
  revealMs?: number
}

/**
 * Tall pieces (trees, the house, the well) fade while the farmer stands behind them, so the farmer always reads.
 * The boxes are cached until a piece moves. A piece whose box holds the farmer only hides them when
 * its picture is opaque over their body (a box's empty corners never fade the house); that pixel test runs only
 * when the farmer or piece moved.
 */
export class OcclusionFade {
  private readonly occluders: Occluder[]
  private readonly body: Box = { x: 0, y: 0, width: FARMER_BODY_WIDTH_PX, height: FARMER_BODY_HEIGHT_PX }

  /** The farmer, as last seen. */
  private readonly foot: Stand = { x: Number.NaN, y: Number.NaN, depth: Number.NaN }
  /** A piece changed since the farmer was last looked for behind them. */
  private isStale = false
  /** Grows with every piece that comes, goes, moves or shows another picture. */
  private changes = 0

  constructor(
    images: readonly Phaser.GameObjects.Image[],
    private readonly coversPoint: CoversPoint,
    /** Opens a window round the farmer through tall pieces instead of fading them whole. */
    private readonly cutout?: OcclusionCutout,
  ) {
    this.occluders = []
    for (const image of images) this.add(image)
  }

  add(image: Phaser.GameObjects.Image) {
    if (image.displayHeight < OCCLUDER_MIN_HEIGHT_PX) return
    this.changes++
    this.occluders.push({
      image,
      box: boxOf(image),
      faded: occludedAlphaOf(pieceNameOf(image)),
      covering: false,
      hiding: false,
      pendingMs: 0,
    })
    this.isStale = true
  }

  /**
   * A tree the farmer stands behind starts to fall as this copy: the farmer stays in sight through it, as they were
   * through the tree, until it has gone by (Lucas 2026-12-25: they vanished right after the last blow).
   */
  falling(image: Phaser.GameObjects.Image): void {
    this.add(image)
    const occluder = this.occluders.find((each) => each.image === image)
    if (!occluder) return
    if (!this.coversFarmer(occluder)) {
      this.remove(image)
      return
    }
    occluder.isFalling = true
    occluder.covering = occluder.hiding = true
    if (this.cutout?.fits(image)) this.cutout.set(image, true)
    else image.setAlpha(occluder.faded)
  }

  remove(image: Phaser.GameObjects.Image) {
    const i = this.occluders.findIndex((each) => each.image === image)
    if (i < 0) return
    const isWindowed = this.cutout?.fits(image)
    if (isWindowed) this.cutout?.set(image, false)
    if (image.alpha !== 1 && (!isWindowed || this.occluders[i]!.revealMs !== undefined)) image.setAlpha(1)
    this.occluders.splice(i, 1)
    this.changes++
  }

  /** A piece new on the map, or showing another picture (a sapling grown into a tree): it hides by what it is now. */
  redrawn(image: Phaser.GameObjects.Image): void {
    this.remove(image)
    this.add(image)
  }

  /** Refresh only the moved piece and test even a stationary farmer against its new picture. */
  moved(image: Phaser.GameObjects.Image): void {
    const occluder = this.occluders.find((each) => each.image === image)
    if (!occluder) return
    occluder.box = boxOf(image)
    this.isStale = true
    this.changes++
  }

  /** Tells apart two arrangements of the pieces, for what is worked out from where they stand. */
  get version(): number {
    return this.changes
  }

  /**
   * How much of an oval behind a piece stays clear of the tall pieces in front of that piece: the share of its radii
   * (world px) it can have round (x, y) before one of them covers its rim. 1 = all of it, 0 = its middle is covered or all but.
   */
  clearShare(behind: Phaser.GameObjects.Image, x: number, y: number, radiusX: number, radiusY: number): number {
    const oval = { x: x - radiusX, y: y - radiusY, width: radiusX * 2, height: radiusY * 2 }
    const inFront = this.occluders.filter(
      ({ image, box, isFalling }) =>
        !isFalling && image.visible && image.depth > behind.depth && boxesOverlap(box, oval),
    )
    const isCovered = (dx: number, dy: number) =>
      inFront.some(({ image }) => this.coversPoint(image, x + dx * radiusX, y + dy * radiusY))
    if (inFront.length === 0) return 1
    if (isCovered(0, 0)) return 0
    for (let ring = 1; ring <= CLEAR_RINGS; ring++) {
      const share = ring / CLEAR_RINGS
      if (RING_PROBES.some(({ x: dx, y: dy }) => isCovered(dx * share, dy * share))) return (ring - 1) / CLEAR_RINGS
    }
    return 1
  }

  /** The pieces covering a point on the ground (world px) turn see-through for a while, wherever the farmer is. */
  reveal(x: number, y: number, ms: number, foliageOnly = false): void {
    for (const occluder of this.occluders) {
      if (foliageOnly && !FOLIAGE_PIECES.has(pieceNameOf(occluder.image))) continue
      const isInFront = sortYOfDepth(occluder.image.depth) > y
      const covers = REVEAL_PROBES_PX.some((dx) => this.coversPoint(occluder.image, x + dx, y))
      if (isInFront && covers) occluder.revealMs = ms
    }
  }

  /** Whether any piece in front of the farmer is faded (or fading) now. */
  get hidingFarmer(): boolean {
    // Through a window the farmer shows as they are: a ghost only over a piece that fades.
    return this.occluders.some((occluder) => occluder.hiding && !this.cutout?.fits(occluder.image))
  }

  /** Fades the pieces in front of the farmer; the others back in. */
  update(deltaMs: number, farmer: Stand): void {
    this.followFalling()
    const { x, y, depth } = this.foot
    if (this.isStale || farmer.x !== x || farmer.y !== y || farmer.depth !== depth) this.findHiders(farmer)
    this.cutout?.follow(farmer.x, farmer.y)
    for (const occluder of this.occluders) {
      settleHiding(occluder, deltaMs)
      if (this.cutout?.fits(occluder.image)) {
        this.cutout.set(occluder.image, occluder.hiding)
        if (occluder.revealMs === undefined) continue
      }
      const { image, faded } = occluder
      const isRevealing = (occluder.revealMs ?? 0) > 0
      if (isRevealing) occluder.revealMs! -= deltaMs
      const isHiding = occluder.hiding && !this.cutout?.fits(image)
      const target = isRevealing ? REVEALING_ALPHA : isHiding ? faded : 1
      if (image.alpha !== target) image.setAlpha(fadeToward(image.alpha, target, deltaMs, faded))
      if (!isRevealing && image.alpha === target) occluder.revealMs = undefined
    }
  }

  /** A falling tree is where it has got to by now; one that is down, or has let the farmer show again, is done with. */
  private followFalling(): void {
    for (const occluder of this.occluders.filter(({ isFalling }) => isFalling)) {
      const { image, hiding } = occluder
      const isDone = !hiding && (image.alpha === 1 || this.cutout?.fits(image))
      if (!image.active || isDone) this.forget(occluder)
      else this.moved(image)
    }
  }

  private forget(occluder: Occluder): void {
    if (this.cutout?.fits(occluder.image)) this.cutout.set(occluder.image, false)
    this.occluders.splice(this.occluders.indexOf(occluder), 1)
  }

  private findHiders({ x, y, depth }: Stand): void {
    this.isStale = false
    Object.assign(this.foot, { x, y, depth })
    this.body.x = x - FARMER_BODY_WIDTH_PX / 2
    this.body.y = y - FARMER_BODY_HEIGHT_PX
    for (const occluder of this.occluders) {
      occluder.covering = this.coversFarmer(occluder)
      // Once it has gone by, a falling tree lands on whoever it lands on.
      if (occluder.isFalling && !occluder.covering) occluder.hiding = false
    }
  }

  /** Whether a piece hides the farmer where they were last seen. */
  private coversFarmer({ image, box }: Occluder): boolean {
    const { x, y, depth } = this.foot
    return (
      hidesFarmer(box, image.depth, this.body, depth) &&
      BODY_PROBES.some((share) => this.coversPoint(image, x, y - share * FARMER_BODY_HEIGHT_PX))
    )
  }
}

function boxOf(image: Phaser.GameObjects.Image): Box {
  const { x, y, width, height } = image.getBounds()
  return { x, y, width, height }
}

/** Moves `hiding` to `covering` once they have disagreed for the hide or show delay. */
function settleHiding(occluder: Occluder, deltaMs: number): void {
  if (occluder.covering === occluder.hiding) {
    occluder.pendingMs = 0
    return
  }
  occluder.pendingMs += deltaMs
  const delay = occluder.covering ? OCCLUSION_HIDE_AFTER_MS : OCCLUSION_SHOW_AFTER_MS
  if (occluder.pendingMs >= delay) {
    occluder.hiding = occluder.covering
    occluder.pendingMs = 0
  }
}
