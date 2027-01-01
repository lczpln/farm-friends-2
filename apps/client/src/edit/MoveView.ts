import { tileToWorld, vec2, type MapPiece, type Vec2 } from '@ff2/shared'
import type Phaser from 'phaser'
import type { ScreenBox } from './buttonsAt'
import { MoveButtons } from './MoveButtons'
import { MoveMarks } from './MoveMarks'
import { moveCells } from './moveCells'
import { PIECES_ATLAS_KEY, SHADOW_FRAME_SUFFIX } from '../constants/assets'
import { DEPTH } from '../constants/depth'
import { MOVE } from '../constants/edit'
import { ROOM_LAYER } from '../constants/interiors'
import { SHADOW_ALPHA } from '../constants/shadow'
import { UI_DEPTH } from '../constants/ui'
import { ROOM_DEPTH } from '../farm/interior/InteriorParts'
import { coverScreen } from '../input/coverScreen'
import type { GroundBox } from '../world/depth'
import type { GroundShadows } from '../world/GroundShadows'
import { shadowStampOf } from '../world/PieceLayer'
import { pieceArtFrame } from '../world/pieceName'
import { standPiece } from '../world/StandingPieces'

const nobody = (): Vec2[] => []

export function stand(image: Phaser.GameObjects.Image, piece: MapPiece, shadows: GroundShadows) {
  const foot = tileToWorld(piece.position.x, piece.position.y, vec2())
  if (piece.onRight !== undefined) image.setFrame(pieceArtFrame(piece))
  image.setPosition(foot.x, foot.y).setScale(1)
  standPiece(image, piece)
  shadows.replace(piece.id, shadowStampOf(image.texture, image.frame.name, piece, foot.x, foot.y))
}

const boxOf = ({ left, top, width, height }: GroundBox, onScreen: (at: Vec2) => Vec2): ScreenBox => {
  const from = onScreen(vec2(left, top))
  const to = onScreen(vec2(left + width, top + height))
  return { left: from.x, top: from.y, right: to.x, bottom: to.y }
}

/** A garden in hand is many pictures in one. */
const picturesOf = (image: Phaser.GameObjects.Image | Phaser.GameObjects.Container) =>
  'list' in image ? (image.list as Phaser.GameObjects.Image[]) : [image]

/** Only the temporary drawing moves. The farmer still sees the original obstacles until the server accepts. */
export class MoveView {
  readonly buttons: MoveButtons
  private readonly marks: MoveMarks
  private readonly shadow: Phaser.GameObjects.Image | undefined
  private readonly shield: Phaser.GameObjects.Zone
  private readonly uncoverScreen: () => void
  private readonly foot: Vec2
  private readonly offset: Vec2
  private readonly rest: Vec2
  private readonly lift = { y: 0 }
  private readonly shake = { x: 0 }
  /** In a building: over its room, with no sun to cast a shadow. */
  private readonly isIndoors: boolean

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly piece: MapPiece,
    private readonly image: Phaser.GameObjects.Image | Phaser.GameObjects.Container,
    private readonly shadows: GroundShadows,
    {
      uncover = false,
      fresh = false,
      construction = false,
      isIndoors = false,
      attachment,
      built = piece,
      people = nobody,
    }: {
      uncover?: boolean
      fresh?: boolean
      construction?: boolean
      isIndoors?: boolean
      attachment?: MapPiece
      /** The piece with the ground it covers as built, where that is not its own footprint (stationAsBuilt). */
      built?: MapPiece
      /** Who stands about (tiles): the marks go under them. */
      people?: () => Iterable<Vec2>
    } = {},
  ) {
    this.isIndoors = isIndoors
    const depth = construction ? DEPTH.farmerGhost - 3 : DEPTH.bubbles
    this.rest = this.project(piece.position.x, piece.position.y)
    this.foot = { ...this.rest }
    this.marks = new MoveMarks({
      scene,
      cellsAt: (position) => moveCells(built, position, attachment),
      from: fresh ? undefined : piece.position,
      people,
      depths: {
        raised: depth - 1,
        ground: isIndoors ? ROOM_DEPTH + ROOM_LAYER.walkTarget : DEPTH.groundMarkers,
      },
    })
    this.offset = vec2()
    this.shield = scene.add
      .zone(0, 0, scene.scale.width, scene.scale.height)
      .setOrigin(0)
      .setScrollFactor(0)
      .setDepth(UI_DEPTH + 100)
      .setInteractive()
    this.uncoverScreen = coverScreen(scene, this.shield)
    this.buttons = new MoveButtons(scene)
    const stamp =
      !isIndoors && 'texture' in image && shadowStampOf(image.texture, image.frame.name, piece, image.x, image.y)
    if (stamp) {
      shadows.replace(piece.id, null)
      this.shadow = scene.add
        .image(image.x, image.y, PIECES_ATLAS_KEY, stamp.frame)
        .setDepth(DEPTH.shadows)
        .setAlpha(SHADOW_ALPHA)
    }
    image.setDepth(depth)
    scene.tweens.add({ targets: this.lift, y: uncover ? 44 : MOVE.liftPx, duration: MOVE.liftMs, ease: 'Quad.easeOut' })
    this.update()
  }

  private project(x: number, y: number) {
    return tileToWorld(x, y, vec2())
  }

  /** The ground point under the lifted piece (world px). */
  get ground(): Vec2 {
    return this.foot
  }

  update(deltaMs = 0) {
    const { width, height, worldView, zoom } = this.scene.cameras.main
    if (this.shield.width !== width || this.shield.height !== height) {
      this.shield.setSize(width, height)
      this.shield.input?.hitArea.setSize(width, height)
    }
    const { x, y } = this.foot
    this.image.setPosition(Math.round(x + this.shake.x), Math.round(y - this.lift.y))
    this.shadow
      ?.setPosition(x, y)
      .setScale(1 - ((1 - MOVE.shadowScale) * Math.min(this.lift.y, MOVE.liftPx)) / MOVE.liftPx)
    this.marks.update(deltaMs)
    const onScreen = (at: Vec2) => vec2((at.x - worldView.x) * zoom, (at.y - worldView.y) * zoom)
    this.buttons.follow(
      onScreen(vec2(x + this.offset.x, y + this.offset.y)),
      this.marks.fromBox && boxOf(this.marks.fromBox, onScreen),
      deltaMs,
    )
  }

  /** Over the other side of the gate the piece is another drawing. */
  redraw() {
    if (!('texture' in this.image)) return
    const frame = pieceArtFrame(this.piece)
    this.image.setFrame(frame)
    this.shadow?.setFrame(`${frame}${SHADOW_FRAME_SUFFIX}`)
  }

  preview(position: Vec2, valid: boolean, ms: number) {
    const pt = this.project(position.x, position.y)
    this.scene.tweens.killTweensOf(this.foot)
    this.scene.tweens.add({ targets: this.foot, ...pt, duration: ms, ease: 'Quad.easeOut' })
    this.buttons.allow(valid)
    this.blush(!valid)
    const box = this.marks.show(position, valid)
    this.offset.x = box.left + box.width / 2 - pt.x
    this.offset.y = box.top + box.height - pt.y
  }

  /** Reddens the piece itself over a place that is refused. */
  private blush(isRefused: boolean): void {
    for (const picture of picturesOf(this.image)) {
      if (isRefused) picture.setTint(MOVE.refusedTint)
      else picture.clearTint()
    }
  }

  refuse() {
    this.scene.tweens.killTweensOf(this.shake)
    this.shake.x = 0
    this.scene.tweens.add({
      targets: this.shake,
      x: 1,
      duration: MOVE.shakeMs,
      ease: (t: number) => Math.sin(t * Math.PI * 2 * MOVE.swings) * MOVE.shakePx,
      onComplete: () => {
        this.shake.x = 0
      },
    })
  }

  private land(onLand: () => void, onDone: () => void) {
    this.update()
    onLand()
    // Animate a separate target. The mailbox flag hop cancels its own image tweens.
    const scale = vec2(MOVE.scaleX, MOVE.scaleY)
    this.image.setScale(scale.x, scale.y)
    this.scene.tweens.add({
      targets: scale,
      x: 1,
      y: 1,
      duration: MOVE.squashMs,
      ease: 'Quad.easeOut',
      onUpdate: () => this.image.setScale(scale.x, scale.y),
      onComplete: () => {
        if ('texture' in this.image && !this.isIndoors) stand(this.image, this.piece, this.shadows)
        else this.image.destroy()
        this.shadow?.destroy()
        this.uncoverScreen()
        this.shield.destroy()
        this.buttons.destroy()
        this.marks.destroy()
        onDone()
      },
    })
  }

  settle(returning: boolean, onLand: () => void, onDone: () => void) {
    const { tweens } = this.scene
    this.buttons.setShown(false)
    this.marks.end()
    this.blush(false)
    tweens.killTweensOf(this.shake)
    this.shake.x = 0
    tweens.killTweensOf(this.lift)
    const drop = () =>
      tweens.add({
        targets: this.lift,
        y: 0,
        duration: MOVE.dropMs,
        ease: 'Quad.easeIn',
        onComplete: () => this.land(onLand, onDone),
      })
    if (returning) {
      tweens.killTweensOf(this.foot)
      tweens.add({
        targets: this.foot,
        ...this.rest,
        duration: MOVE.returnMs,
        ease: 'Sine.easeInOut',
        onComplete: drop,
      })
    } else drop()
  }
}
