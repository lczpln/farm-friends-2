import {
  DANILO_BOX_PAUSE_MS,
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

/** Where Danilo is in his round: off the farm, walking in, at the box, walking out. */
type Phase = 'away' | 'in' | 'atBox' | 'out'

/** What a step of his round brought about, for the room to act on. */
export type DaniloEvent = 'atBox' | 'gone' | null

/**
 * Danilo's midnight round on one farm (Lucas 2026-12-11), run by the farm room: in at the gate, over to the shipping
 * box, a pause there (the room collects and pays at that moment), and back out the gate. Only the walk lives here; the
 * rules (what is due, what is paid) stay in the shared shipping module.
 */
export class DaniloVisit {
  private phase: Phase = 'away'
  private leaveAt = 0
  private readonly walker: NpcWalker

  constructor(
    readonly state: NpcFields,
    private readonly gate: Vec2,
    private readonly boxStand: Vec2,
    private readonly box: Vec2,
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

  /** Comes in at the gate and heads for the box. */
  start(): void {
    if (this.active) return
    this.phase = 'in'
    this.state.x = this.gate.x
    this.state.y = this.gate.y
    this.state.outside = true
    this.walker.setOff([this.boxStand])
  }

  update(deltaMs: number, now: number): DaniloEvent {
    switch (this.phase) {
      case 'away':
        return null
      case 'in': {
        const arrived = this.walker.step(this.state, deltaMs, this.facing)
        this.state.moving = !arrived
        if (!arrived) return null
        this.phase = 'atBox'
        this.leaveAt = now + DANILO_BOX_PAUSE_MS
        this.state.facing = facingOfTileDelta(this.box.x - this.state.x, this.box.y - this.state.y, this.facing)
        return 'atBox'
      }
      case 'atBox':
        if (now < this.leaveAt) return null
        this.phase = 'out'
        this.walker.setOff([this.gate])
        return null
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
