import {
  FENCE_FRAME,
  fenceBlockers,
  fenceFoot,
  fenceFootprint,
  fenceKey,
  fenceLineOf,
  type FenceRun,
  type GroundPolygon,
  type MapPiece,
} from '@ff2/shared'
import type Phaser from 'phaser'
import { PIECES_ATLAS_KEY } from '../../constants/assets'
import { FENCE_LANDING, FENCE_PIECE_FIRST_ID, FENCE_STROKE, FENCE_TARGET } from '../../constants/fence'
import type { Interactions } from '../../interaction/Interactions'
import { prefersReducedMotion } from '../../ui/kit/feel'
import type { GroundShadows } from '../../world/GroundShadows'
import { addPieceImage, shadowStampOf } from '../../world/PieceLayer'
import type { Base } from '../../world/standingOrder'
import { standBase } from '../../world/StandingPieces'
import { endsOf, type Corner } from './fenceStroke'

/** A run on the screen. */
export interface ShownRun {
  run: FenceRun
  piece: MapPiece
  image: Phaser.GameObjects.Image
  /** Where its foot rests (world px). */
  footY: number
  motion?: Phaser.Tweens.TweenChain
  waiting?: Phaser.Time.TimerEvent
}

export interface FenceLayerParts {
  scene: Phaser.Scene
  shadows: GroundShadows
  interactions: Interactions
  /** The owner may tap a run to store it. */
  tappable: boolean
  /** A run came down: its place, which one of the wave it is and whether it is the last. */
  landed: (run: FenceRun, index: number, last: boolean) => void
}

const cornerKey = ({ u, v }: Corner): string => `${u},${v}`

/** The map piece a run is drawn as. */
export function fencePieceOf(run: FenceRun, id: number): MapPiece {
  return {
    id,
    piece: FENCE_FRAME[run.gate ? 'gate' : 'run'][run.dir],
    position: fenceFoot(run),
    footprint: fenceFootprint(run),
  }
}

/**
 * Where a run stands in the order of the pieces: on its line alone, as things stand flush against that line on both
 * sides (`cutsThrough`), inside the thickness of its boards.
 */
function lineBaseOf({ u, v, dir }: FenceRun): Base {
  return dir === 'u' ? { u0: u, v0: v, u1: u + 1, v1: v } : { u0: u, v0: v, u1: u, v1: v + 1 }
}

/** The decoration fence that stands on the farm (Lucas 2026-12-28), kept in step with the farm's layout. */
export class FenceLayer {
  private readonly shown = new Map<string, ShownRun>()
  private nextId = FENCE_PIECE_FIRST_ID

  constructor(private readonly p: FenceLayerParts) {}

  get runs(): FenceRun[] {
    return [...this.shown.values()].map(({ run }) => run)
  }

  get gates(): ShownRun[] {
    return [...this.shown.values()].filter(({ run }) => run.gate)
  }

  /** What the fence blocks: the gates let everyone through. */
  footprints(): GroundPolygon[] {
    return fenceBlockers(this.runs)
  }

  has(run: FenceRun): boolean {
    return this.shown.has(fenceKey(run))
  }

  /** The posts that stand, where a new line may join. */
  posts(): Corner[] {
    return this.runs.flatMap(endsOf)
  }

  isPost(corner: Corner): boolean {
    return this.posts().some((post) => post.u === corner.u && post.v === corner.v)
  }

  runOfPiece(pieceId: number): FenceRun | undefined {
    return [...this.shown.values()].find(({ piece }) => piece.id === pieceId)?.run
  }

  /** The straight line a run is part of. */
  lineOf(run: FenceRun): FenceRun[] {
    return fenceLineOf(this.runs, run)
  }

  imageOf(run: FenceRun): Phaser.GameObjects.Image | undefined {
    return this.shown.get(fenceKey(run))?.image
  }

  /** Shows these runs and no others. New ones come down in a wave when `animated`. Returns whether anything changed. */
  sync(runs: readonly FenceRun[], animated: boolean): boolean {
    const moves = animated && !prefersReducedMotion()
    const wanted = new Map(runs.map((run) => [fenceKey(run), run]))
    let changed = false
    for (const [key, shown] of this.shown) {
      const next = wanted.get(key)
      if (next && !!next.gate === !!shown.run.gate) continue
      this.remove(key, shown, moves && !next)
      changed = true
    }
    const stood = [...this.shown.values()]
    const added = runs.filter((run) => !this.shown.has(fenceKey(run))).map((run) => this.add(run))
    if (moves) this.landAll(added, stood)
    else for (const shown of added) this.castShadow(shown)
    return changed || added.length > 0
  }

  /** The shadow of the frame a run shows now. */
  castShadow({ piece, image, footY }: ShownRun): void {
    const atlas = this.p.scene.textures.get(PIECES_ATLAS_KEY)
    this.p.shadows.replace(piece.id, shadowStampOf(atlas, image.frame.name, piece, image.x, footY))
  }

  private add(run: FenceRun): ShownRun {
    const piece = fencePieceOf(run, this.nextId++)
    const image = addPieceImage(this.p.scene, piece)
    standBase(image, lineBaseOf(run), image.depth)
    const shown: ShownRun = { run, piece, image, footY: image.y }
    this.shown.set(fenceKey(run), shown)
    if (this.p.tappable) this.p.interactions.addPiece(piece, image, FENCE_TARGET)
    return shown
  }

  private remove(key: string, shown: ShownRun, sinks: boolean): void {
    const { piece, image } = shown
    this.shown.delete(key)
    shown.waiting?.remove(false)
    shown.motion?.stop()
    this.p.interactions.removePiece(piece.id)
    this.p.shadows.replace(piece.id, null)
    if (sinks) sinkFence(this.p.scene, image)
    else image.destroy()
  }

  /** The new runs come down one after another, in the order they were drawn; what stood gives way as they lock on. */
  private landAll(added: readonly ShownRun[], stood: readonly ShownRun[]): void {
    added.forEach((shown, index) => {
      shown.image.setAlpha(FENCE_STROKE.alpha).setY(shown.footY - FENCE_STROKE.liftPx)
      shown.waiting = this.p.scene.time.delayedCall(index * FENCE_LANDING.everyMs, () =>
        this.land(shown, stood, index, index === added.length - 1),
      )
    })
  }

  /** The run hops out of its ghost and comes down hard. */
  private land(shown: ShownRun, stood: readonly ShownRun[], index: number, last: boolean): void {
    const { image, footY, run } = shown
    const { hopMs, hopPx, stretch, squash, squashMs, settleMs } = FENCE_LANDING
    image.setAlpha(1)
    const hop = { t: 0 }
    shown.motion = this.p.scene.tweens.chain({
      targets: image,
      tweens: [
        {
          targets: hop,
          t: 1,
          duration: hopMs,
          ease: 'Sine.easeInOut',
          onStart: () => image.setScale(1, stretch),
          onUpdate: () => image.setY(Math.round(footY - Math.sin(hop.t * Math.PI) * hopPx)),
        },
        {
          scaleY: squash,
          duration: squashMs,
          onStart: () => {
            image.setY(footY)
            this.castShadow(shown)
            this.nudgeBeside(run, stood)
            this.p.landed(run, index, last)
          },
        },
        { scaleY: 1, duration: settleMs, ease: 'Quad.easeOut' },
      ],
    })
  }

  private nudgeBeside(run: FenceRun, stood: readonly ShownRun[]): void {
    const posts = new Set(endsOf(run).map(cornerKey))
    const targets = stood
      .filter((shown) => this.shown.get(fenceKey(shown.run)) === shown)
      .filter((shown) => endsOf(shown.run).some((post) => posts.has(cornerKey(post))))
      .map(({ image }) => image)
    if (targets.length === 0) return
    this.p.scene.tweens.killTweensOf(targets)
    for (const image of targets) image.setScale(1)
    this.p.scene.tweens.add({
      targets,
      scaleY: FENCE_LANDING.nudge,
      duration: FENCE_LANDING.nudgeMs,
      yoyo: true,
      ease: 'Quad.easeOut',
    })
  }
}

/** A run goes back into the ground and is gone. */
export function sinkFence(scene: Phaser.Scene, image: Phaser.GameObjects.Image): void {
  scene.tweens.killTweensOf(image)
  image.disableInteractive()
  scene.tweens.add({
    targets: image,
    scaleY: 0,
    alpha: 0,
    duration: FENCE_STROKE.sinkMs,
    onComplete: () => image.destroy(),
  })
}
