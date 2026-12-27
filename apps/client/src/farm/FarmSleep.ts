import { BED_SIDE, FARM_COMMAND, vec2 } from '@ff2/shared'
import type Phaser from 'phaser'
import type { GameAudio } from '../audio/GameAudio'
import { SOUND } from '../constants/audio'
import { CHARACTER_CYCLE } from '../constants/character'
import { ACTION } from '../constants/interaction'
import { LIGHT_MAP_DEPTH } from '../constants/lighting'
import { BLANKET_BREATH_MS, SLEEP_DIM, SLEEP_DIM_MS, SLEEP_MARK } from '../constants/sleep'
import type { Player } from '../entities/Player'
import type { ActionBubbles } from '../interaction/ActionBubbles'
import { addIcon } from '../ui/icons'
import { pieceCoversPoint } from '../world/pieceOpacity'
import type { FarmSession } from './FarmSession'

const FOLDED = 'esteira-cobertor_recolhido'
/** Art events in the deitar and acordar clips. Phaser numbers frames from one. */
const COVER_FRAME = 6 + 1
const UNCOVER_FRAME = 1 + 1
const YAWN_FRAME = 3 + 1

/** The document owns sleep. A join or a correction goes straight to the matching pose, silently. */
export class FarmSleep {
  readonly side = BED_SIDE
  private readonly mat: Phaser.GameObjects.Image
  private readonly blanket: Phaser.GameObjects.Image
  private readonly shade: Phaser.GameObjects.Rectangle
  private readonly marks: Phaser.GameObjects.Image[]
  private asleep = false
  animating = false
  private yawned = false
  private since = 0
  covered = false

  constructor(
    private scene: Phaser.Scene,
    private player: Player,
    private session: FarmSession,
    private bubbles: ActionBubbles,
    private audio: GameAudio,
    images: readonly Phaser.GameObjects.Image[],
  ) {
    this.mat = images.find((i) => i.name === 'esteira')!
    this.blanket = images.find((i) => i.name === FOLDED)!
    // The room loads flat pieces at floor depth. Leave space for a single rim under both layers.
    this.mat.setDepth(this.mat.depth + 1)
    this.blanket.setDepth(this.mat.depth + 0.01)
    this.shade = scene.add
      .rectangle(0, 0, 1, 1, 0)
      .setScrollFactor(0)
      .setDepth(LIGHT_MAP_DEPTH + 1)
      .setAlpha(0)
    this.marks = Array.from({ length: SLEEP_MARK.count }, () =>
      addIcon(scene, 0, 0, SLEEP_MARK.icon)
        .setDepth(LIGHT_MAP_DEPTH + 2)
        .setVisible(false),
    )
  }

  get resting() {
    return this.asleep || this.animating
  }

  /** The room is taken down: its mat and blanket go with it, and the dark and the marks drawn here go too. */
  destroy() {
    this.scene.tweens.killTweensOf(this.shade)
    this.shade.destroy()
    for (const mark of this.marks) mark.destroy()
  }

  hit(x: number, y: number) {
    return [this.mat, this.blanket].some((i) =>
      pieceCoversPoint(i, i.x + (x - i.x) / i.scaleX, i.y + (y - i.y) / i.scaleY),
    )
  }

  show() {
    if (this.skip()) return
    this.bubbles.show({
      target: 'cama',
      tile: this.side,
      anchor: vec2(this.mat.x, this.mat.y),
      actions: [this.asleep ? ACTION.wake : ACTION.sleep],
      outline: { images: [this.mat, this.blanket], baseDepth: this.mat.depth },
    })
  }

  change(sleep: boolean) {
    this.player.stopPath()
    this.session.reportPosition(this.player.position, this.player.facing, false)
    if (this.session.run({ type: sleep ? FARM_COMMAND.deitar : FARM_COMMAND.acordar }).refusal) return
    this.start(sleep)
    if (sleep) this.audio.play(SOUND.lieDown)
    else this.dim(false)
  }

  private start(sleep: boolean) {
    this.asleep = sleep
    this.animating = true
    this.yawned = false
    for (const mark of this.marks) mark.setVisible(false)
    this.player.face(this.player.position.x, this.player.position.y - 1)
    this.player.startWork(sleep ? CHARACTER_CYCLE.lieDown : CHARACTER_CYCLE.wake)
  }

  private dim(instant: boolean) {
    this.scene.tweens.killTweensOf(this.shade)
    const alpha = this.asleep ? 1 - SLEEP_DIM : 0
    if (instant) this.shade.setAlpha(alpha)
    else this.scene.tweens.add({ targets: this.shade, alpha, duration: SLEEP_DIM_MS })
  }

  private finish(instant: boolean) {
    this.animating = false
    this.covered = this.asleep
    this.since = this.scene.time.now
    if (instant || this.asleep) this.dim(instant)
    if (!this.asleep) this.player.endWork()
  }

  skip() {
    if (!this.animating) return false
    if (!this.asleep && !this.yawned) this.audio.play(SOUND.yawn)
    this.finish(true)
    return true
  }

  /** Reuse one set of scene images. A restored sleeper needs no timers or previous animation state. */
  private driftMarks(elapsed: number) {
    const { x, y, scaleX: scale } = this.mat
    const cycle = elapsed / BLANKET_BREATH_MS
    this.marks.forEach((mark, index) => {
      const t = (cycle + index / this.marks.length) % 1
      const alpha = Math.min(1, t / SLEEP_MARK.fadeIn, (1 - t) / SLEEP_MARK.fadeOut)
      const dx = SLEEP_MARK.pillowX + t * SLEEP_MARK.drift + SLEEP_MARK.sway * Math.sin(t * Math.PI * 2)
      mark
        .setVisible(!this.bubbles.isOpen)
        .setPosition(x + dx * scale, y + (SLEEP_MARK.pillowY - t * SLEEP_MARK.rise) * scale)
        .setScale(scale * (SLEEP_MARK.startScale + t * (SLEEP_MARK.endScale - SLEEP_MARK.startScale)))
        .setAlpha(alpha)
    })
  }

  update() {
    const sleep = !!this.session.store.doc.energy.sleep
    if (sleep !== this.asleep) {
      this.start(sleep)
      this.finish(true)
    }
    if (!this.resting && this.blanket.frame.name === FOLDED) return
    const camera = this.scene.cameras.main
    if (this.shade.width !== camera.width + 2 || this.shade.height !== camera.height + 2)
      this.shade.setPosition(camera.width / 2, camera.height / 2).setSize(camera.width + 2, camera.height + 2)
    const sprite = this.player.sprite
    const anim = sprite.anims
    if (this.animating) {
      const frame = anim.currentFrame?.index ?? 0
      if (this.asleep && frame >= COVER_FRAME) this.covered = true
      if (!this.asleep) {
        if (frame >= UNCOVER_FRAME) this.covered = false
        if (frame >= YAWN_FRAME && !this.yawned) {
          this.audio.play(SOUND.yawn)
          this.yawned = true
        }
      }
      if (!anim.isPlaying) this.finish(false)
    }
    const elapsed = this.scene.time.now - this.since
    const scale = this.mat.scaleX
    if (this.resting) {
      // The clip's pivot starts beside the mat and ends at its centre, head on the pillow.
      const progress = anim.currentFrame?.progress ?? 0
      const t = this.animating ? (this.asleep ? progress : 1 - progress) : 1
      sprite.setPosition(sprite.x + (this.mat.x - sprite.x) * t, sprite.y + (this.mat.y - scale - sprite.y) * t)
    }
    if (this.asleep && !this.animating) {
      if (anim.currentAnim && (!anim.currentFrame?.isLast || anim.isPlaying)) {
        anim.setProgress(1)
        anim.pause()
      }
      this.driftMarks(elapsed)
    }
    const frame = this.covered
      ? 'esteira-cobertor_respirar ' +
        Math.floor((((this.animating ? 0 : elapsed) % BLANKET_BREATH_MS) * 4) / BLANKET_BREATH_MS)
      : FOLDED
    if (this.blanket.frame.name !== frame) this.blanket.setFrame(frame)
    const depth = this.covered ? sprite.depth + 1 : this.mat.depth + 0.01
    if (this.blanket.depth !== depth) this.blanket.setDepth(depth)
  }
}
