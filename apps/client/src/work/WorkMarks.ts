import { placePlotMark } from '../farm/plotSpace'
import { tileToWorld, vec2, type Vec2 } from '@ff2/shared'
import type Phaser from 'phaser'
import { DEPTH } from '../constants/depth'
import {
  MAX_WORK_MARKS,
  WORK_MARK_CURRENT_KEY,
  WORK_MARK_DONE,
  WORK_MARK_DONE_POOL,
  WORK_MARK_KEY,
  WORK_MARK_PULSE,
  WORK_MARK_REFUSED,
} from '../constants/interaction'
import { shakeFeel } from '../ui/kit/feel'
import { depthOfRaisedMark, keepOffFarmer } from '../world/depth'
import type { Job } from './nearestJob'
import { createWorkMarkTextures } from './workMarkTextures'

const CELL_CENTRE = 0.5
const FULL_TURN = Math.PI * 2

/** A waiting cell, and whether the farmer is working it now. */
export interface MarkedCell extends Job {
  current: boolean
}

export interface WorkMarkRefuseLook {
  px: number
  swings: number
  ms: number
  fadeMs?: number
  /** The mark takes this colour while it shakes (tilling outside the garden fence, #139). */
  tint?: number
}

/**
 * What the player sees of the work queue: one mark per waiting cell (a fixed pool), pulsing softly with a ripple
 * along the field, the cell being worked drawn stronger, and a mark that swells and fades where a cell was done.
 */
export class WorkMarks {
  private readonly marks: Phaser.GameObjects.Image[] = []
  /** Pulse phase of each mark, by its cell (set when the marks are laid). */
  private readonly phases: number[] = []
  private readonly done: Phaser.GameObjects.Image[] = []
  private readonly refused: Phaser.GameObjects.Image[] = []
  private readonly refusedTweens: (Phaser.Tweens.Tween | undefined)[] = []
  private nextDone = 0
  private nextRefused = 0
  private clockMs = 0
  private readonly scratch = vec2()

  constructor(
    private readonly scene: Phaser.Scene,
    /** Where the farmer stands now (his sprite). */
    private readonly farmer: Vec2,
    private readonly depth: number = DEPTH.groundMarkers,
  ) {
    createWorkMarkTextures(scene)
    for (let i = 0; i < MAX_WORK_MARKS; i++) {
      this.marks.push(this.addMark(WORK_MARK_KEY))
      this.phases.push(0)
    }
    for (let i = 0; i < WORK_MARK_DONE_POOL; i++) {
      this.done.push(this.addMark(WORK_MARK_CURRENT_KEY))
      this.refused.push(this.addMark(WORK_MARK_CURRENT_KEY))
      this.refusedTweens.push(undefined)
    }
  }

  /** Lays the marks on the waiting cells; `current` ones are being worked. */
  show(cells: readonly MarkedCell[]): void {
    this.marks.forEach((mark, i) => {
      const job = cells[i]
      mark.setVisible(job !== undefined)
      if (!job) return
      this.place(mark, job)
      mark.setTexture(job.current ? WORK_MARK_CURRENT_KEY : WORK_MARK_KEY).setAlpha(1)
      this.phases[i] = (job.u + job.v) * WORK_MARK_PULSE.phasePerCell
    })
  }

  /** A cell was done: its mark swells and fades. */
  finish(job: Job): void {
    const mark = this.done[this.nextDone]!
    this.nextDone = (this.nextDone + 1) % this.done.length
    this.scene.tweens.killTweensOf(mark)
    this.place(mark, job)
    // The pool's marks come back: each starts at its own size, never at the one its last swell left it with.
    mark.setVisible(true).setAlpha(1).setScale(1)
    this.scene.tweens.add({
      targets: mark,
      scale: WORK_MARK_DONE.scale,
      alpha: 0,
      duration: WORK_MARK_DONE.durationMs,
      ease: 'Quad.easeOut',
      onComplete: () => mark.setVisible(false),
    })
  }

  /** A cell's work was refused: its mark shakes sideways and disappears. */
  refuse(job: Job, look: WorkMarkRefuseLook = WORK_MARK_REFUSED): void {
    const slot = this.nextRefused
    this.nextRefused = (this.nextRefused + 1) % this.refused.length
    const mark = this.refused[slot]!
    this.refusedTweens[slot]?.stop()
    this.scene.tweens.killTweensOf(mark)
    this.place(mark, job)
    mark.setVisible(true).setAlpha(1)
    if (look.tint !== undefined) mark.setTint(look.tint)
    else mark.clearTint()
    if (look.fadeMs && look.fadeMs > 0) {
      this.scene.tweens.add({
        targets: mark,
        alpha: 0,
        delay: Math.max(0, look.ms - look.fadeMs),
        duration: look.fadeMs,
        ease: 'Quad.easeIn',
      })
    }
    this.refusedTweens[slot] = shakeFeel(this.scene, [mark], look, () => {
      mark.setVisible(false)
      this.refusedTweens[slot] = undefined
    })
  }

  /** Pulses the waiting marks (the one being worked stays steady); those over the crowns keep off the farmer. */
  update(deltaMs: number): void {
    this.clockMs = (this.clockMs + deltaMs) % WORK_MARK_PULSE.periodMs
    const turn = (this.clockMs / WORK_MARK_PULSE.periodMs) * FULL_TURN
    const { low, high } = WORK_MARK_PULSE
    for (let i = 0; i < this.marks.length; i++) {
      const mark = this.marks[i]!
      if (!mark.visible) break
      if (this.isRaised) keepOffFarmer(mark, this.farmer, this.depth)
      if (mark.texture.key === WORK_MARK_CURRENT_KEY) continue
      const wave = (Math.sin(turn - this.phases[i]!) + 1) / 2
      mark.setAlpha(low + (high - low) * wave)
    }
  }

  private get isRaised(): boolean {
    return this.depth !== DEPTH.groundMarkers
  }

  private addMark(key: string): Phaser.GameObjects.Image {
    return this.scene.add.image(0, 0, key).setDepth(this.depth).setVisible(false)
  }

  private place(mark: Phaser.GameObjects.Image, job: Job): void {
    tileToWorld(job.u + CELL_CENTRE, job.v + CELL_CENTRE, this.scratch)
    const depth = this.isRaised ? depthOfRaisedMark(this.scratch, this.farmer, this.depth) : this.depth
    placePlotMark(this.scene, mark, this.scratch, depth)
  }
}
