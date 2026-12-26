import { estufaOf } from '../farm/plotSpace'
import {
  findPath,
  vec2,
  treeForSapling,
  PATH_ARRIVAL_DISTANCE_TILES,
  type CollisionGrid,
  type Vec2,
  type WorkArea,
} from '@ff2/shared'
import type Phaser from 'phaser'
import { WORK_LOOK } from '../constants/effects'
import {
  MAX_WORK_MARKS,
  WORK_DURATION_MS,
  WORK_IMPACT_MS,
  WORK_STAND_TILES,
  type ActionId,
} from '../constants/interaction'
import type { Player } from '../entities/Player'
import { nearestJob, type Job } from './nearestJob'
import { WorkMarks, type MarkedCell, type WorkMarkRefuseLook } from './WorkMarks'

const CELL_CENTRE = 0.5

/** A marked cell and what to do there. */
export interface WorkJob extends Job {
  action: ActionId
  /** The seed to plant, for planting jobs. */
  seedId?: string
  /** True when queued by a drag gesture rather than a single tap. */
  fromDrag?: boolean
  /** The hoe's or the can's work area around the cell (#401). */
  area?: WorkArea
  /** An area's plots no earlier mark covers, centre first; marked on the ground, worked in one swing. */
  cells?: Job[]
  /** What the area costs at once. */
  energy?: number
  /** The chore it belongs to (`chores/FarmerChores`), worked when that one's turn comes. */
  chore?: number
}

type State = 'idle' | 'walking' | 'working'

/**
 * Cells marked for work (way 3): the farmer works through them on their own, nearest first, walking within reach
 * of each, facing it, then working it: the farmer plays the action's cycle and the rule is applied when the tool
 * lands (WORK_IMPACT_MS), so the ground changes on the blow. WorkMarks shows what is still to do.
 */
export class WorkQueue {
  /** The chore whose marks he works now: the others wait, however near they are. */
  turn: number | undefined
  private readonly jobs: WorkJob[] = []
  private readonly marks: WorkMarks
  private state: State = 'idle'
  private current: WorkJob | undefined
  private workedMs = 0
  private landed = false

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly player: Player,
    private readonly collision: CollisionGrid,
    private readonly perform: (job: WorkJob) => boolean,
    marksDepth?: number,
  ) {
    this.marks = new WorkMarks(scene, player.sprite, marksDepth)
  }

  get pending(): readonly WorkJob[] {
    return this.jobs
  }

  get isBusy(): boolean {
    return this.state !== 'idle' || this.jobs.length > 0
  }

  /** At a plot, working it. */
  get isWorking(): boolean {
    return this.state === 'working'
  }

  /** Whether a mark fits: on a cell with none yet, and no more marks than there may be. */
  takes(job: WorkJob): boolean {
    const marked = this.jobs.reduce((sum, other) => sum + (other.cells?.length ?? 1), 0)
    return (
      marked + (job.cells?.length ?? 1) <= MAX_WORK_MARKS &&
      !this.jobs.some((other) => other.u === job.u && other.v === job.v)
    )
  }

  /** Marks a cell (or an area's plots); false when the mark does not fit. */
  add(job: WorkJob): boolean {
    if (!this.takes(job)) return false
    this.jobs.push(job)
    this.syncMarkers()
    return true
  }

  /** Whether a chore has marks left. */
  has(chore: number): boolean {
    return this.jobs.some((job) => job.chore === chore)
  }

  /** Drops one chore's marks; if he was at one of them, he stops. */
  drop(chore: number): void {
    if (this.current?.chore === chore) {
      if (this.state === 'working') this.player.endWork()
      else this.player.stopPath()
      this.current = undefined
      this.state = 'idle'
    }
    const kept = this.jobs.filter((job) => job.chore !== chore)
    this.jobs.splice(0, this.jobs.length, ...kept)
    this.syncMarkers()
  }

  /** Shakes a brief mark on a cell whose work was refused, then removes it. */
  refuse(cell: Job, look?: WorkMarkRefuseLook): void {
    this.marks.refuse(cell, look)
  }

  /** Drops every mark and stops the work (a walk order or the keyboard takes over). */
  clear(): void {
    if (this.state === 'working') this.player.endWork()
    this.jobs.length = 0
    this.current = undefined
    this.state = 'idle'
    this.syncMarkers()
  }

  update(deltaMs: number, paused = false): void {
    this.marks.update(deltaMs)
    if (paused) {
      if (this.state === 'working') {
        if (this.landed && this.current) {
          const index = this.jobs.indexOf(this.current)
          if (index >= 0) this.jobs.splice(index, 1)
        }
        this.player.endWork()
        this.current = undefined
        this.state = 'idle'
        this.syncMarkers()
      } else if (this.state === 'walking') {
        this.player.stopPath()
        this.current = undefined
        this.state = 'idle'
        this.syncMarkers()
      }
      return
    }
    if (this.state === 'idle') this.startNext()
    const job = this.current
    if (!job) return
    if (this.state === 'walking') {
      if (this.inReach(job)) this.beginWork(job)
      else if (!this.player.isWalkingPath) this.finish(job, false)
    } else if (this.state === 'working') {
      this.workedMs += deltaMs
      if (!this.landed && this.workedMs >= (WORK_IMPACT_MS[job.action] ?? WORK_DURATION_MS)) this.land(job)
      if (this.workedMs >= WORK_DURATION_MS) this.finish(job, true)
    }
  }

  private startNext(): void {
    if (this.jobs.length === 0) return
    const due = this.jobs.filter((job) => job.chore === this.turn)
    const job = due[nearestJob(due, this.player.position)]
    if (!job) return
    this.current = job
    if (this.inReach(job)) {
      this.beginWork(job)
      return
    }
    const target = vec2(job.u + CELL_CENTRE, job.v + CELL_CENTRE)
    const path = treeForSapling(job.seedId)
      ? this.pathBesideSapling(target)
      : findPath(estufaOf(this.scene)?.map.collision ?? this.collision, this.player.position, target)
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
    this.workedMs = 0
    this.landed = false
    this.state = 'working'
    const look = WORK_LOOK[job.action]
    if (look) this.player.startWork(look.cycle)
    this.syncMarkers()
  }

  /** The tool lands: the rule is applied and the marks fade (unless refused). */
  private land(job: WorkJob): void {
    this.landed = true
    if (this.perform(job)) for (const cell of job.cells ?? [job]) this.marks.finish(cell)
  }

  /** Removes the job; lands it first if the farmer worked it and it has not landed yet. */
  private finish(job: WorkJob, worked: boolean): void {
    if (worked && !this.landed) this.land(job)
    if (this.state === 'working') this.player.endWork()
    const index = this.jobs.indexOf(job)
    if (index >= 0) this.jobs.splice(index, 1)
    this.current = undefined
    this.state = 'idle'
    this.syncMarkers()
  }

  // A trellis blocks the edge of the planting cell as soon as it lands. Work from an adjacent
  // cell centre, even when the player tapped the ground under their own feet.
  private pathBesideSapling({ x, y }: Vec2): Vec2[] {
    const from = this.player.position
    const distance = (p: Vec2) => Math.hypot(from.x - p.x, from.y - p.y)
    const stands = [vec2(x + 1, y), vec2(x - 1, y), vec2(x, y + 1), vec2(x, y - 1)]
    for (const stand of stands.sort((a, b) => distance(a) - distance(b))) {
      const path = findPath(this.collision, from, stand)
      const end = path.at(-1)
      if (end && end.x === stand.x && end.y === stand.y) return path
    }
    return []
  }

  private inReach(job: WorkJob): boolean {
    const { x, y } = this.player.position
    const du = Math.abs(job.u + CELL_CENTRE - x)
    const dv = Math.abs(job.v + CELL_CENTRE - y)
    if (treeForSapling(job.seedId)) {
      // Distance to the nearest of the four neighbouring centres.
      return Math.hypot(Math.max(du, dv) - 1, Math.min(du, dv)) <= PATH_ARRIVAL_DISTANCE_TILES
    }
    return Math.hypot(du, dv) <= WORK_STAND_TILES
  }

  private syncMarkers(): void {
    const working = this.state === 'working' ? this.current : undefined
    const cells: MarkedCell[] = []
    for (const job of this.jobs) {
      for (const cell of job.cells ?? [job]) cells.push({ u: cell.u, v: cell.v, current: job === working })
    }
    this.marks.show(cells)
  }
}
