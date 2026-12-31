import { tileToWorld, vec2, TILE_HEIGHT, TILE_WIDTH, type MapPiece, type Vec2 } from '@ff2/shared'
import type Phaser from 'phaser'
import { moveCells } from './moveCells'
import { PIECES_ATLAS_KEY, SHADOW_FRAME_SUFFIX } from '../constants/assets'
import { DEPTH } from '../constants/depth'
import { MOVE, MOVE_MARK } from '../constants/edit'
import { ICONS_KEY } from '../constants/entry'
import { HUD_SCENE } from '../constants/entryArt'
import { HUD_ICON } from '../constants/hud'
import { WORK_MARK_SHAPE } from '../constants/interaction'
import { SHADOW_ALPHA } from '../constants/shadow'
import { UI_DEPTH } from '../constants/ui'
import { iconFrame } from '../ui/icons'
import { paintDiamondTexture } from '../work/workMarkTextures'
import { depthOfPiece } from '../world/depth'
import type { GroundShadows } from '../world/GroundShadows'
import { shadowStampOf } from '../world/PieceLayer'
import { pieceArtFrame } from '../world/pieceName'

function makeMarks(scene: Phaser.Scene) {
  const shape = { width: TILE_WIDTH, height: TILE_HEIGHT, ...WORK_MARK_SHAPE }
  for (const mark of Object.values(MOVE_MARK)) {
    const old = mark === MOVE_MARK.old
    paintDiamondTexture(
      scene,
      mark.key,
      shape,
      {
        colours: { contour: 0x30140f, line: mark.line, fill: mark.fill },
        alpha: { contour: 1, line: 1, fill: old ? 0 : 1 },
      },
      old ? MOVE.dashPx : undefined,
    )
  }
}

function button(scene: Phaser.Scene, texture: string, icon: string) {
  const disc = scene.add.image(0, 0, texture)
  const glyph = scene.add.image(0, 0, ICONS_KEY, iconFrame(scene, icon))
  return scene.add
    .container(0, 0, [disc, glyph])
    .setSize(disc.width, disc.height)
    .setDepth(UI_DEPTH + 1)
    .setScrollFactor(0)
}

export function stand(image: Phaser.GameObjects.Image, piece: MapPiece, shadows: GroundShadows) {
  const foot = tileToWorld(piece.position.x, piece.position.y, vec2())
  if (piece.onRight !== undefined) image.setFrame(pieceArtFrame(piece))
  image.setPosition(foot.x, foot.y).setDepth(depthOfPiece(piece)).setScale(1)
  shadows.replace(piece.id, shadowStampOf(image.texture, image.frame.name, piece, foot.x, foot.y))
}

/** Only the temporary drawing moves. The farmer still sees the original obstacles until the server accepts. */
export class MoveView {
  private readonly original: Phaser.GameObjects.Image[]
  private readonly marks: Phaser.GameObjects.Image[] = []
  private readonly tintPulse = { alpha: MOVE.faint }
  private readonly markDepth: number
  private readonly shadow: Phaser.GameObjects.Image | undefined
  private readonly shield: Phaser.GameObjects.Zone
  private readonly ok: Phaser.GameObjects.Container
  private readonly cancel: Phaser.GameObjects.Container
  private readonly pulse: Phaser.Tweens.Tween
  private readonly foot: Vec2
  private readonly offset: Vec2
  private readonly rest: Vec2
  private readonly lift = { y: 0 }
  private readonly shake = { x: 0 }
  private readonly roomScale?: number
  private readonly attachment?: MapPiece
  /** What the marks on the ground are of. */
  private readonly built: MapPiece

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly piece: MapPiece,
    private readonly image: Phaser.GameObjects.Image | Phaser.GameObjects.Container,
    private readonly shadows: GroundShadows,
    {
      uncover = false,
      fresh = false,
      construction = false,
      roomScale,
      attachment,
      built = piece,
    }: {
      uncover?: boolean
      fresh?: boolean
      construction?: boolean
      roomScale?: number
      attachment?: MapPiece
      /** The piece with the ground it covers as built, where that is not its own footprint (stationAsBuilt). */
      built?: MapPiece
    } = {},
  ) {
    this.roomScale = roomScale
    this.attachment = attachment
    this.built = built
    const depth = construction ? DEPTH.farmerGhost - 3 : DEPTH.bubbles
    makeMarks(scene)
    this.rest = this.project(piece.position.x, piece.position.y)
    if (roomScale) image.setScale(roomScale)
    this.foot = { ...this.rest }
    this.original = moveCells(built, piece.position, attachment).map(({ u, v }) => {
      const pt = this.project(u + 0.5, v + 0.5)
      return scene.add
        .image(pt.x, pt.y, MOVE_MARK.old.key)
        .setScale(roomScale ?? 1)
        .setDepth(roomScale ? depth - 3 : DEPTH.groundMarkers)
    })
    if (fresh) this.original.forEach((mark) => mark.setVisible(false))
    this.markDepth = depth - 2
    this.pulse = scene.tweens.add({
      targets: this.tintPulse,
      alpha: MOVE.bright,
      duration: MOVE.pulseMs / 2,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
      onUpdate: () => {
        for (const mark of this.marks) mark.setAlpha(this.tintPulse.alpha)
      },
    })
    this.offset = vec2()
    this.shield = scene.add
      .zone(0, 0, scene.scale.width, scene.scale.height)
      .setOrigin(0)
      .setScrollFactor(0)
      .setDepth(UI_DEPTH + 100)
      .setInteractive()
    this.ok = button(scene, HUD_SCENE.doneButton, HUD_ICON.done)
    this.cancel = button(scene, HUD_SCENE.closeButton, 'fechar')
    const stamp =
      !roomScale && 'texture' in image && shadowStampOf(image.texture, image.frame.name, piece, image.x, image.y)
    if (stamp) {
      shadows.replace(piece.id, null)
      this.shadow = scene.add
        .image(image.x, image.y, PIECES_ATLAS_KEY, stamp.frame)
        .setDepth(depth - 1)
        .setAlpha(SHADOW_ALPHA)
    }
    image.setDepth(depth)
    scene.tweens.add({ targets: this.lift, y: uncover ? 44 : MOVE.liftPx, duration: MOVE.liftMs, ease: 'Quad.easeOut' })
    this.update()
  }

  private project(x: number, y: number) {
    const p = tileToWorld(x, y, vec2())
    const scale = this.roomScale ?? 1
    return vec2(p.x * scale, p.y * scale)
  }

  /** The ground point under the lifted piece (world px). */
  get ground(): Vec2 {
    return this.foot
  }

  get buttons() {
    return { ok: vec2(this.ok.x, this.ok.y), cancel: vec2(this.cancel.x, this.cancel.y) }
  }

  /** The button at a point of the screen. */
  hit(x: number, y: number): 'ok' | 'cancel' | null {
    const { ok, cancel } = this.buttons
    const isOn = (at: Vec2) => Math.hypot(x - at.x, y - at.y) <= this.ok.width / 2
    if (isOn(ok)) return 'ok'
    return isOn(cancel) ? 'cancel' : null
  }

  /** The button a tap began and ended on. */
  pressed({ x, y, downX, downY }: Phaser.Input.Pointer): 'ok' | 'cancel' | null {
    const button = this.hit(x, y)
    return button === this.hit(downX, downY) ? button : null
  }

  update() {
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
    const r = this.ok.width / 2,
      gap = MOVE.gapPx
    const mid = Math.max(2 * r + gap, Math.min(width - 2 * r - gap, (x + this.offset.x - worldView.x) * zoom))
    const row = Math.round(
      Math.max(gap + r, Math.min(height - r - gap, (y + this.offset.y - worldView.y) * zoom + r + gap)),
    )
    this.ok.setPosition(Math.round(mid + r + gap / 2), row)
    this.cancel.setPosition(Math.round(mid - r - gap / 2), row)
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
    this.ok.setAlpha(valid ? 1 : MOVE.blockedAlpha)
    // A saved foot can be off-grid. Rebuild the marks for the actual landing cells, keeping
    // the dashed source outline and the sprite's pivot independent of the snapped footprint.
    const cells = moveCells(this.built, position, this.attachment)
    let left = Infinity,
      right = -Infinity,
      bottom = -Infinity
    cells.forEach(({ u, v }, i) => {
      const center = this.project(u + 0.5, v + 0.5)
      const mark = (this.marks[i] ??= this.scene.add.image(0, 0, MOVE_MARK.valid.key).setDepth(this.markDepth))
      mark
        .setScale(this.roomScale ?? 1)
        .setTexture(valid ? MOVE_MARK.valid.key : MOVE_MARK.blocked.key)
        .setVisible(true)
        .setAlpha(this.tintPulse.alpha)
        .setPosition(center.x, center.y)
      left = Math.min(left, center.x)
      right = Math.max(right, center.x)
      bottom = Math.max(bottom, center.y)
    })
    for (let i = cells.length; i < this.marks.length; i++) this.marks[i]!.setVisible(false)
    this.offset.x = (left + right) / 2 - pt.x
    this.offset.y = bottom + (TILE_HEIGHT * (this.roomScale ?? 1)) / 2 - pt.y
  }

  /** Gone from the tap on until the answer: the press is seen at once, however slow the server. */
  showButtons(areShown: boolean): void {
    this.ok.setVisible(areShown)
    this.cancel.setVisible(areShown)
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
    const factor = this.roomScale ?? 1
    this.image.setScale(scale.x * factor, scale.y * factor)
    this.scene.tweens.add({
      targets: scale,
      x: 1,
      y: 1,
      duration: MOVE.squashMs,
      ease: 'Quad.easeOut',
      onUpdate: () => this.image.setScale(scale.x * factor, scale.y * factor),
      onComplete: () => {
        if ('texture' in this.image && !this.roomScale) stand(this.image, this.piece, this.shadows)
        else this.image.destroy()
        this.shadow?.destroy()
        this.shield.destroy()
        this.ok.destroy()
        this.cancel.destroy()
        this.marks.forEach((obj) => obj.destroy())
        this.original.forEach((obj) => obj.destroy())
        onDone()
      },
    })
  }

  settle(returning: boolean, onLand: () => void, onDone: () => void) {
    const { tweens } = this.scene
    this.showButtons(false)
    this.pulse.stop()
    this.marks.forEach((mark) => mark.setVisible(false))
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
