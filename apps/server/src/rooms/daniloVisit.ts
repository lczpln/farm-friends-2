import {
  DANILO_LOOK,
  DANILO_NAME,
  DANILO_WALK_SPEED_TILES_PER_SECOND,
  FACINGS,
  facingOfTileDelta,
  type CollisionGrid,
  type Facing,
  type Vec2,
} from '@ff2/shared'
import { NpcWalker } from './npcWalker'
import type { NpcFields } from './villageNpcs'

/** Where Danilo is in his round: off the farm, walking to a stop, standing at it, walking out. */
type Phase = 'away' | 'walking' | 'atStop' | 'out'

/** The places of his round (#289): the shipping box, then the mailbox when he brings letters. */
export type DaniloStopKind = 'box' | 'mailbox'

/** One place of his round: where he stands, what he faces, how long he stays. */
export interface DaniloStop {
  kind: DaniloStopKind
  stand: Vec2
  faces: Vec2
  pauseMs: number
}

/** What a step of his round brought about, for the room to act on: he reached a stop, or left the farm. */
export type DaniloEvent = DaniloStopKind | 'gone' | null

/**
 * Danilo's midnight round on one farm (Lucas 2026-12-11), run by the farm room: in at the gate, over to each stop of
 * the round (the shipping box, then the mailbox with letters, #289), a pause at each (the room settles the box or
 * delivers the letters at that moment), and back out the gate. Only the walk lives here; the rules (what is due, what
 * is paid) stay in shared code.
 */
export class DaniloVisit {
  private phase: Phase = 'away'
  private leaveAt = 0
  private stops: readonly DaniloStop[] = []
  private next = 0
  private readonly walker: NpcWalker

  constructor(
    readonly state: NpcFields,
    private readonly gate: Vec2,
    grid: CollisionGrid,
  ) {
    this.walker = new NpcWalker(grid, DANILO_WALK_SPEED_TILES_PER_SECOND)
    state.name = DANILO_NAME
    state.look = JSON.stringify(DANILO_LOOK)
    state.outside = false
    state.moving = false
    state.x = gate.x
    state.y = gate.y
    state.facing = FACINGS[0]
  }

  get active(): boolean {
    return this.phase !== 'away'
  }

  /** Comes in at the gate and heads for the first stop, then each in turn. */
  start(stops: readonly DaniloStop[]): void {
    if (this.active || stops.length === 0) return
    this.stops = stops
    this.next = 0
    this.state.x = this.gate.x
    this.state.y = this.gate.y
    this.state.outside = true
    this.walkTo(this.stops[0]!)
  }

  update(deltaMs: number, now: number): DaniloEvent {
    switch (this.phase) {
      case 'away':
        return null
      case 'walking': {
        const arrived = this.walker.step(this.state, deltaMs, this.facing)
        this.state.moving = !arrived
        if (!arrived) return null
        const stop = this.stops[this.next]!
        this.phase = 'atStop'
        this.leaveAt = now + stop.pauseMs
        const { x, y } = stop.faces
        this.state.facing = facingOfTileDelta(x - this.state.x, y - this.state.y, this.facing)
        return stop.kind
      }
      case 'atStop': {
        if (now < this.leaveAt) return null
        this.next++
        const stop = this.stops[this.next]
        if (stop) this.walkTo(stop)
        else {
          this.phase = 'out'
          this.walker.setOff([this.gate])
        }
        return null
      }
      case 'out': {
        const arrived = this.walker.step(this.state, deltaMs, this.facing)
        this.state.moving = !arrived
        if (!arrived) return null
        this.phase = 'away'
        this.state.outside = false
        return 'gone'
      }
    }
  }

  private walkTo(stop: DaniloStop): void {
    this.phase = 'walking'
    this.walker.setOff([stop.stand])
  }

  private get facing(): Facing {
    return (FACINGS as readonly string[]).includes(this.state.facing) ? (this.state.facing as Facing) : FACINGS[0]
  }
}

/** A free cell beside a point (the shipping box blocks its own), nearest first; the point itself if none is free. */
export function standBeside(grid: CollisionGrid, at: Vec2, reach: number): Vec2 {
  let best: Vec2 | undefined
  let bestDistance = Infinity
  const { x, y } = at
  for (let du = -reach; du <= reach; du++) {
    for (let dv = -reach; dv <= reach; dv++) {
      const u = Math.floor(x) + du + 0.5
      const v = Math.floor(y) + dv + 0.5
      if (grid.isBlockedAt(u, v)) continue
      const distance = Math.hypot(u - x, v - y)
      if (distance > 0.5 && distance < bestDistance) {
        best = { x: u, y: v }
        bestDistance = distance
      }
    }
  }
  return best ?? { x, y }
}
