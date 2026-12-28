import {
  checkFence,
  countOf,
  FARM_COMMAND,
  FARM_REFUSAL,
  FENCE_BATCH_MAX,
  FENCE_ITEM,
  fenceKey,
  fenceSite,
  tileToWorld,
  vec2,
  worldToTile,
  type FarmRefusal,
  type FenceItemId,
  type FenceRun,
  type FenceSite,
  type Vec2,
} from '@ff2/shared'
import Phaser from 'phaser'
import type { GameAudio } from '../../audio/GameAudio'
import { SOUND } from '../../constants/audio'
import { DEPTH } from '../../constants/depth'
import { FENCE_CORNER, FENCE_PIECE_FIRST_ID, FENCE_STROKE, FENCE_TEXT } from '../../constants/fence'
import type { EnergyCostTag } from '../../ui/EnergyCostTag'
import type { ToolLook } from '../../ui/hud/ToolChip'
import { prefersReducedMotion } from '../../ui/kit/feel'
import type { Toast } from '../../ui/kit/Toast'
import { addPieceImage } from '../../world/PieceLayer'
import type { FarmSession } from '../FarmSession'
import { fencePieceOf, sinkFence, type FenceLayer } from './FenceLayer'
import { gateEdge, nearestEdge, nextCorner, runsAlong, startCorner, walkPath, type Corner } from './fenceStroke'

export interface FenceLayingParts {
  scene: Phaser.Scene
  session: FarmSession
  layer: FenceLayer
  audio: GameAudio
  toast: Toast
  /** The number beside the finger: how many pieces the line takes. */
  costTag: EnergyCostTag
  /** The number left in the Bolsa changed under the chip. */
  countChanged: () => void
}

/** A run the finger drew and has not let go of yet. */
interface Ghost {
  run: FenceRun
  image: Phaser.GameObjects.Image
  refusal: FarmRefusal | null
}

/**
 * Laying the decoration fence with the stack in hand (Lucas 2026-12-28, in batches without opening the Bolsa again):
 * the finger draws a line from corner to corner, the runs show as ghosts, and letting go sends them all at once. What
 * may not stand is red as it is drawn and stays out of what is sent. The gate goes in the opening near the finger; nothing
 * goes over a run that stands.
 */
export class FenceLaying {
  private item: FenceItemId | undefined
  private path: Corner[] = []
  private ghosts: Ghost[] = []
  private site: FenceSite | null = null
  private drawing = false
  /** What was said during this stroke, so nothing is said twice. */
  private readonly said = new Set<string>()
  private readonly corner: Phaser.GameObjects.Graphics

  constructor(private readonly p: FenceLayingParts) {
    this.corner = p.scene.add.graphics().setDepth(DEPTH.forestPlaces).setVisible(false)
  }

  get isHolding(): boolean {
    return this.item !== undefined
  }

  /** The stack ran out and the server took all of it: it may put itself away. */
  get isSpent(): boolean {
    return !!this.item && !this.drawing && this.held === 0
  }

  /** What the chip shows: the piece and how many are left, less those being drawn. */
  get look(): ToolLook | undefined {
    return this.item && { iconId: this.item, count: this.held - this.good.length }
  }

  hold(item: FenceItemId): void {
    this.cancel()
    this.item = item
    this.p.countChanged()
  }

  drop(): void {
    this.cancel()
    this.item = undefined
  }

  down(pointer: Phaser.Input.Pointer): void {
    if (!this.item) return
    this.cancel()
    const { ground, wilds, fieldOrigin, store } = this.p.session
    this.site = fenceSite({
      ground,
      wilds,
      ...(fieldOrigin ? { fieldOrigin } : {}),
      doc: store.doc,
      now: store.now(),
    })
    this.drawing = true
    this.p.audio.play(SOUND.pieceLift)
    const finger = this.tileUnder(pointer)
    if (this.item === FENCE_ITEM.gate) this.show([this.gateNear(finger)])
    else {
      this.path = [startCorner(finger, this.p.layer.posts())]
      this.markCorner()
    }
  }

  move(pointer: Phaser.Input.Pointer): void {
    if (!this.drawing) return
    const finger = this.tileUnder(pointer)
    if (this.item === FENCE_ITEM.gate) this.show([this.gateNear(finger)])
    else this.follow(finger)
    this.p.costTag.show(this.good.length, pointer.x, pointer.y - FENCE_STROKE.countLiftPx, this.look?.iconId)
  }

  up(pointer: Phaser.Input.Pointer): void {
    if (!this.drawing || !this.item) return
    // A tap lays one run, on the edge nearest the finger.
    if (this.item === FENCE_ITEM.run && this.path.length === 1 && this.ghosts.length === 0)
      this.show([nearestEdge(this.tileUnder(pointer))])
    const ghosts = this.ghosts
    const runs = this.good
    this.ghosts = []
    this.endStroke()
    if (runs.length > 0) {
      const { refusal } = this.p.session.run({ type: FARM_COMMAND.cercar, item: this.item, runs })
      if (refusal) this.refuse(refusal as FarmRefusal)
    }
    // The runs that stand now are the layer's, in the very place of their ghosts.
    for (const ghost of ghosts) {
      if (ghost.refusal) this.shakeAway(ghost)
      else ghost.image.destroy()
    }
    this.p.countChanged()
  }

  /** The line under the finger is given up: nothing is laid. */
  cancel(): void {
    for (const { image } of this.ghosts) sinkFence(this.p.scene, image)
    this.ghosts = []
    this.endStroke()
  }

  private endStroke(): void {
    this.drawing = false
    this.path = []
    this.said.clear()
    this.corner.setVisible(false)
    this.p.costTag.hide()
  }

  private get held(): number {
    return this.item ? countOf(this.p.session.store.doc.inventory, this.item) : 0
  }

  private get good(): FenceRun[] {
    return this.ghosts.filter(({ refusal }) => !refusal).map(({ run }) => run)
  }

  private gateNear(finger: Vec2): FenceRun {
    const { layer } = this.p
    return { ...gateEdge(finger, layer.posts(), (run) => layer.has(run)), gate: true }
  }

  private tileUnder(pointer: Phaser.Input.Pointer): Vec2 {
    const { x, y } = pointer.positionToCamera(this.p.scene.cameras.main) as Phaser.Math.Vector2
    return worldToTile(x, y, vec2())
  }

  /** The line grows, corner by corner, to where the finger is. */
  private follow(finger: Vec2): void {
    for (let steps = 0; steps < FENCE_BATCH_MAX; steps++) {
      const next = nextCorner(this.path.at(-1)!, finger)
      if (!next) return
      const path = walkPath(this.path, next)
      const fresh = runsAlong(path).filter((run) => !this.p.layer.has(run))
      const isLonger = fresh.length > this.ghosts.length
      if (isLonger && this.good.length >= this.held) return this.say(FENCE_TEXT.spent[this.item!])
      if (fresh.length > FENCE_BATCH_MAX) return
      this.path = path
      this.show(fresh)
      this.markCorner()
    }
  }

  /** Shows these runs as ghosts: new ones rise, the ones the finger took back sink. */
  private show(runs: readonly FenceRun[]): void {
    const keys = new Set(runs.map(fenceKey))
    const gone = this.ghosts.filter(({ run }) => !keys.has(fenceKey(run)))
    for (const { image } of gone) sinkFence(this.p.scene, image)
    this.ghosts = this.ghosts.filter((ghost) => !gone.includes(ghost))
    const known = new Set(this.ghosts.map(({ run }) => fenceKey(run)))
    const fresh = runs.filter((run) => !known.has(fenceKey(run)))
    for (const run of fresh) this.addGhost(run)
    if (gone.length === 0 && fresh.length === 0) return
    if (fresh.length === 0) this.p.audio.play(SOUND.pieceDrag)
    this.p.countChanged()
  }

  private addGhost(run: FenceRun): void {
    const { scene, audio } = this.p
    const refusal = this.site ? checkFence(this.site, [...this.good, run]) : FARM_REFUSAL.spotTaken
    const image = addPieceImage(scene, fencePieceOf(run, FENCE_PIECE_FIRST_ID)).setAlpha(FENCE_STROKE.alpha)
    image.y -= FENCE_STROKE.liftPx
    this.ghosts.push({ run, image, refusal })
    if (refusal) {
      image.setTint(FENCE_STROKE.refusedTint).setTintMode(Phaser.TintModes.ADD)
      this.refuse(refusal, run)
    } else audio.playInRow(SOUND.pieceDrag)
    if (prefersReducedMotion()) return
    image.setScale(1, 0)
    scene.tweens.add({ targets: image, scaleY: 1, duration: FENCE_STROKE.riseMs, ease: 'Back.easeOut' })
  }

  private refuse(refusal: FarmRefusal, run?: FenceRun): void {
    if (run && this.p.layer.has(run)) return this.say(FENCE_TEXT.overRun)
    this.say(FENCE_TEXT.refusal[refusal] ?? FENCE_TEXT.refusal[FARM_REFUSAL.spotTaken]!)
  }

  private say(words: string): void {
    if (this.said.has(words)) return
    this.said.add(words)
    this.p.audio.play(SOUND.denied)
    this.p.toast.show(words)
  }

  private shakeAway({ image }: Ghost): void {
    const { scene } = this.p
    if (prefersReducedMotion()) return sinkFence(scene, image)
    const { px, ms, swings } = FENCE_STROKE.shake
    scene.tweens.killTweensOf(image)
    image.setScale(1)
    scene.tweens.add({
      targets: image,
      x: image.x + px,
      duration: ms,
      yoyo: true,
      repeat: swings,
      onComplete: () => sinkFence(scene, image),
    })
  }

  /** The corner the line has reached: lime where it meets a fence that stands, red when its last run is refused. */
  private markCorner(): void {
    const at = this.path.at(-1)!
    const { refused, joined, free } = FENCE_CORNER
    const look = this.ghosts.at(-1)?.refusal ? refused : this.p.layer.isPost(at) ? joined : free
    const { x, y } = tileToWorld(at.u, at.v, vec2())
    this.corner.clear().setPosition(Math.round(x), Math.round(y)).setVisible(true)
    this.diamond(look.radius + look.rim, FENCE_CORNER.contour)
    this.diamond(look.radius, look.colour)
  }

  /** A diamond twice as wide as high, row by row on whole pixels, as the ground's tiles. */
  private diamond(radius: number, colour: number): void {
    this.corner.fillStyle(colour)
    for (let row = -radius; row <= radius; row++) {
      const half = (radius - Math.abs(row)) * 2 + 1
      this.corner.fillRect(-half, row, half * 2, 1)
    }
  }
}
