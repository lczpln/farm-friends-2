import {
  atDensity,
  gardenFencePieces,
  nextGardenStep,
  fencePieceId,
  tileToWorld,
  vec2,
  type FieldOrigin,
  type GardenFencePiece,
  type GardenSize,
  type MapPiece,
} from '@ff2/shared'
import Phaser from 'phaser'
import { PIECES_ATLAS_KEY } from '../constants/assets'
import { addIcon } from '../ui/icons'
import { ACTION_ICONS } from '../constants/interaction'
import { GARDEN_GATE } from '../constants/gardenGate'
import { depthOfPiece } from '../world/depth'
import type { GroundShadows } from '../world/GroundShadows'
import { keepOver } from '../world/hangOnPiece'
import { addPieceImage, shadowStampOf } from '../world/PieceLayer'
import { standPiece } from '../world/StandingPieces'

/** What the fence asks of the scene as its boards land: dust at the foot, a short shake, a knock. */
export interface FenceHooks {
  landed: (u: number, v: number, index: number) => void
  grew: () => void
  /** The fence's footprints changed: block the ground again. */
  moved: () => void
}

/** One piece of the fence on screen, with the place it stands (tiles). */
interface ShownPiece {
  image: Phaser.GameObjects.Image
  piece: GardenFencePiece
  shadowId: number
}

/** The icon draws this far over the sign: right in front of it, behind whatever stands before it. */
const MOVE_ICON_OVER_SIGN = 0.01

function moveSignIcon(scene: Phaser.Scene, sign: Phaser.GameObjects.Image) {
  // Centre the existing move glyph on the timber face, covering the expansion mark.
  const icon = addIcon(scene, sign.x, sign.y - atDensity(12), ACTION_ICONS.move).setDisplaySize(
    atDensity(9),
    atDensity(9),
  )
  keepOver(sign, icon, MOVE_ICON_OVER_SIGN)
  return icon
}

/**
 * The garden's fence on screen (#139): one image per run of `cerca-horta` and the sign, laid from the garden's size
 * (the shared gardenFencePieces). When the garden grows, the runs of the side that moves jump one cell out, back to
 * front, and the new corner runs grow out of the ground; a run keeps its key, so it is the same image that moves.
 */
export class GardenFence {
  private moveIcon?: Phaser.GameObjects.Image
  private readonly shown = new Map<string, ShownPiece>()

  private size: GardenSize
  private readonly tweens: Phaser.Tweens.Tween[] = []
  private readonly timers: Phaser.Time.TimerEvent[] = []

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly origin: FieldOrigin,
    private readonly shadows: GroundShadows,
    size: GardenSize,
    private readonly hooks: FenceHooks,
    private readonly id: 'first' | 'second' = 'first',
  ) {
    this.size = size
    this.layAll(size)
  }

  get garden(): GardenSize {
    return this.size
  }

  /** The sign's image (it squashes and hops as it is paid). */
  get sign(): Phaser.GameObjects.Image {
    return this.shown.get('sign')!.image
  }

  /** The sign as a map piece, so it is tapped and outlined like any other piece. */
  get signPiece(): MapPiece {
    return this.mapPiece(this.shown.get('sign')!.piece)
  }

  /** The sign's foot (tiles). */
  get signFoot(): { u: number; v: number } {
    const { piece } = this.shown.get('sign')!
    return { u: piece.u, v: piece.v }
  }

  /** Every footprint the fence blocks now. */
  footprints(): GardenFencePiece['footprint'][] {
    // During the staggered jump the sprites still span two sizes. Collision already uses the paid size.
    return gardenFencePieces(this.origin, this.size).map((piece) => piece.footprint)
  }

  lift() {
    const images = []
    for (const { image, shadowId } of this.shown.values()) {
      images.push(image)
      image.setVisible(false)
      this.shadows.replace(shadowId, null)
    }
    if (this.moveIcon) images.push(this.moveIcon.setVisible(false))
    return images
  }

  /** Shows the fence at a size at once (a doc that arrived, a show hurried to its end). */
  showAt(size: GardenSize): void {
    this.finishMotion()
    this.size = size
    this.layAll(size)
    this.hooks.moved()
  }

  /**
   * The garden grew from the size shown to `to`: `startMs` from now the moving side's runs jump out one after
   * another, and the new corner runs close with the last landing, when `closed` runs. The footprints change at once
   * (the rules already moved them).
   */
  grow(to: GardenSize, startMs: number, closed: () => void): void {
    this.finishMotion()
    this.size = to
    const next = gardenFencePieces(this.origin, to)
    const moving = next.filter((piece) => {
      const shown = this.shown.get(piece.key)
      return shown && (shown.piece.u !== piece.u || shown.piece.v !== piece.v)
    })
    const fresh = next.filter((piece) => !this.shown.has(piece.key))
    const sign = next.find((piece) => piece.key === 'sign')!
    this.shown.get('sign')!.piece = sign
    const boards = moving.filter((piece) => piece !== sign).sort((a, b) => a.u + a.v - (b.u + b.v))
    const startBoards = () => {
      boards.forEach((piece, i) => this.later(i * GARDEN_GATE.boardEveryMs, () => this.jump(piece, i)))
      const { crouchMs, flyMs } = GARDEN_GATE.board
      const landAt = (boards.length - 1) * GARDEN_GATE.boardEveryMs + crouchMs + flyMs
      for (const piece of fresh) this.later(landAt - GARDEN_GATE.growMs, () => this.sprout(piece))
      this.later(landAt, () => {
        if (fresh.length > 0) this.hooks.grew()
        closed()
      })
    }
    // The new front line crosses the sign: it leads the wave, so it is in the air before the first run follows.
    if (moving.includes(sign)) {
      this.later(startMs, () => {
        this.jump(sign, 0)
        this.later(GARDEN_GATE.signLeadMs, startBoards)
      })
    } else {
      this.later(startMs, startBoards)
    }
    this.hooks.moved()
  }

  /** A show was hurried: every board stands where it goes. */
  hurry(): void {
    this.showAt(this.size)
  }

  destroy(): void {
    this.finishMotion()
    for (const shown of this.shown.values()) {
      shown.image.destroy()
      this.shadows.replace(shown.shadowId, null)
    }
    this.shown.clear()
    this.moveIcon?.destroy()
  }

  private later(ms: number, run: () => void): void {
    this.timers.push(this.scene.time.delayedCall(Math.max(0, ms), run))
  }

  private finishMotion(): void {
    for (const timer of this.timers) timer.remove(false)
    this.timers.length = 0
    for (const tween of this.tweens) tween.stop()
    this.tweens.length = 0
  }

  /** Lays every piece of the fence at a size where it stands, dropping the ones that are gone. */
  private layAll(size: GardenSize): void {
    const next = gardenFencePieces(this.origin, size)
    const keys = new Set(next.map((piece) => piece.key))
    for (const [key, shown] of this.shown) {
      if (keys.has(key)) continue
      shown.image.destroy()
      this.shadows.replace(shown.shadowId, null)
      this.shown.delete(key)
    }
    for (const piece of next) this.place(piece)
    this.moveIcon?.destroy()
    this.moveIcon = nextGardenStep(size) ? undefined : moveSignIcon(this.scene, this.sign)
  }

  /** Puts a piece's image on its foot (made the first time), standing still, its shadow under it. */
  private place(piece: GardenFencePiece): ShownPiece {
    let shown = this.shown.get(piece.key)
    const mapPiece = this.mapPiece(piece)
    if (!shown) {
      const image = addPieceImage(this.scene, mapPiece)
      shown = { image, piece, shadowId: mapPiece.id }
      this.shown.set(piece.key, shown)
    }
    shown.piece = piece
    const foot = tileToWorld(piece.u, piece.v, vec2())
    shown.image.setVisible(true).setPosition(foot.x, foot.y).setScale(1).setAngle(0)
    standPiece(shown.image, mapPiece)
    const atlas = this.scene.textures.get(PIECES_ATLAS_KEY)
    this.shadows.replace(shown.shadowId, shadowStampOf(atlas, piece.frame, mapPiece, foot.x, foot.y))
    return shown
  }

  /** One run (or the sign) jumps to its new place: crouch, an arc stretched tall, a bounce on landing. */
  private jump(piece: GardenFencePiece, index: number): void {
    const shown = this.shown.get(piece.key)
    if (!shown) return
    const { board } = GARDEN_GATE
    const image = shown.image
    const from = { x: image.x, y: image.y }
    const to = tileToWorld(piece.u, piece.v, vec2())
    const mapPiece = this.mapPiece(piece)
    shown.piece = piece
    // Its shadow waits where it lands: the ground shows the jump before the board comes down.
    const atlas = this.scene.textures.get(PIECES_ATLAS_KEY)
    this.shadows.replace(shown.shadowId, shadowStampOf(atlas, piece.frame, mapPiece, to.x, to.y))
    // In flight it draws over whatever it passes, as at its new place in front.
    image.setDepth(Math.max(image.depth, depthOfPiece(mapPiece)))
    const flight = { t: 0 }
    const chain = this.scene.tweens.chain({
      targets: image,
      tweens: [
        { scaleY: board.crouchScaleY, duration: board.crouchMs, ease: 'Quad.easeOut' },
        {
          targets: flight,
          t: 1,
          duration: board.flyMs,
          ease: 'Sine.easeInOut',
          onStart: () => image.setScale(1, board.stretchScaleY),
          onUpdate: () => {
            const lift = Math.sin(flight.t * Math.PI) * board.lift
            image.setPosition(
              Math.round(Phaser.Math.Linear(from.x, to.x, flight.t)),
              Math.round(Phaser.Math.Linear(from.y, to.y, flight.t) - lift),
            )
          },
        },
        {
          scaleY: board.landScaleY,
          duration: board.landMs / 2,
          ease: 'Quad.easeOut',
          onStart: () => {
            this.place(piece).image.setScale(1, board.stretchScaleY)
            this.hooks.landed(piece.u, piece.v, index)
          },
        },
        { scaleY: 1, duration: board.landMs / 2, ease: 'Quad.easeIn' },
      ],
    })
    this.tweens.push(chain as unknown as Phaser.Tweens.Tween)
  }

  /** A new corner run grows out of the ground. */
  private sprout(piece: GardenFencePiece): void {
    const shown = this.place(piece)
    shown.image.setScale(1, 0)
    this.tweens.push(
      this.scene.tweens.add({
        targets: shown.image,
        scaleY: 1,
        duration: GARDEN_GATE.growMs,
        ease: 'Back.easeOut',
      }),
    )
  }

  private mapPiece(piece: GardenFencePiece): MapPiece {
    return {
      id: fencePieceId(piece.key, this.id),
      piece: piece.frame,
      position: { x: piece.u, y: piece.v },
      footprint: piece.footprint,
    } as MapPiece
  }
}
