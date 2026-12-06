import { findPath, tileToWorld, vec2, type CollisionGrid } from '@ff2/shared'
import type Phaser from 'phaser'
import { DEPTH } from '../constants/depth'
import {
  MAX_WORK_MARKS,
  WORK_DURATION_MS,
  WORK_MARKER_ALPHA,
  WORK_MARKER_COLOUR,
  WORK_MARKER_KEY,
  WORK_REACH_TILES,
  type ActionId,
} from '../constants/interaction'
import type { Player } from '../entities/Player'
import { nearestJob, type Job } from './nearestJob'

const CELL_CENTRE = 0.5

/** A marked cell and what to do there. */
export interface WorkJob extends Job {
  action: ActionId
  /** The seed to plant, for planting jobs. */
  seedId?: string
}

type State = 'idle' | 'walking' | 'working'

/**
 * Cells marked for work (way 3): the farmer works through them on their own, nearest first, walking within reach
 * of each, facing it, then doing the action. A fixed pool of markers shows what is still to do.
 */
export class WorkQueue {
  private readonly jobs: WorkJob[] = []
  private readonly markers: Phaser.GameObjects.Image[] = []
  private state: State = 'idle'
  private current: WorkJob | undefined
  private workLeftMs = 0
  private readonly scratch = vec2()

  constructor(
    scene: Phaser.Scene,
    private readonly player: Player,
    private readonly collision: CollisionGrid,
    private readonly perform: (job: WorkJob) => void,
  ) {
    for (let i = 0; i < MAX_WORK_MARKS; i++) {
      this.markers.push(
        scene.add
          .image(0, 0, WORK_MARKER_KEY)
          .setTint(WORK_MARKER_COLOUR)
          .setAlpha(WORK_MARKER_ALPHA)
          .setDepth(DEPTH.groundMarkers)
          .setVisible(false),
      )
    }
  }

  get pending(): readonly WorkJob[] {
    return this.jobs
  }

  get isBusy(): boolean {
    return this.state !== 'idle' || this.jobs.length > 0
  }

  /** Marks a cell; false when it is already marked or the queue is full. */
  add(job: WorkJob): boolean {
    if (this.jobs.length >= MAX_WORK_MARKS || this.jobs.some((other) => other.u === job.u && other.v === job.v)) {
      return false
    }
    this.jobs.push(job)
    this.syncMarkers()
    return true
  }

  /** Drops every mark and stops the work (a walk order or the keyboard takes over). */
  clear(): void {
    this.jobs.length = 0
    this.current = undefined
    this.state = 'idle'
    this.syncMarkers()
  }

  update(deltaMs: number): void {
    if (this.state === 'idle') this.startNext()
    const job = this.current
    if (!job) return
    if (this.state === 'walking') {
      if (this.inReach(job)) this.beginWork(job)
      else if (!this.player.isWalkingPath) this.finish(job, false)
    } else if (this.state === 'working') {
      this.workLeftMs -= deltaMs
      if (this.workLeftMs <= 0) this.finish(job, true)
    }
  }

  private startNext(): void {
    const index = nearestJob(this.jobs, this.player.position)
    const job = index >= 0 ? this.jobs[index] : undefined
    if (!job) return
    this.current = job
    if (this.inReach(job)) {
      this.beginWork(job)
      return
    }
    const path = findPath(this.collision, this.player.position, vec2(job.u + CELL_CENTRE, job.v + CELL_CENTRE))
    if (path.length === 0) {
      this.finish(job, false)
      return
    }
    this.player.walkPath(path)
    this.state = 'walking'
  }

  private beginWork(job: WorkJob): void {
    this.player.stopPath()
    this.player.face(job.u + CELL_CENTRE, job.v + CELL_CENTRE)
    this.workLeftMs = WORK_DURATION_MS
    this.state = 'working'
  }

  /** Removes the job; performs it when the farmer got there and worked it. */
  private finish(job: WorkJob, worked: boolean): void {
    if (worked) this.perform(job)
    const index = this.jobs.indexOf(job)
    if (index >= 0) this.jobs.splice(index, 1)
    this.current = undefined
    this.state = 'idle'
    this.syncMarkers()
  }

  private inReach(job: Job): boolean {
    const { x, y } = this.player.position
    return Math.hypot(job.u + CELL_CENTRE - x, job.v + CELL_CENTRE - y) <= WORK_REACH_TILES
  }

  private syncMarkers(): void {
    this.markers.forEach((marker, i) => {
      const job = this.jobs[i]
      marker.setVisible(job !== undefined)
      if (!job) return
      tileToWorld(job.u + CELL_CENTRE, job.v + CELL_CENTRE, this.scratch)
      marker.setPosition(this.scratch.x, this.scratch.y)
    })
  }
}
