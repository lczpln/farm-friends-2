import { FACINGS, NPC, NPCS, NpcBody, type CollisionGrid, type Vec2 } from '@ff2/shared'
import { introduceNpc, type NpcFields } from './npcState'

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
  private readonly body: NpcBody<NpcFields>

  constructor(
    readonly state: NpcFields,
    private readonly gate: Vec2,
    grid: CollisionGrid,
  ) {
    introduceNpc(state, NPC.danilo)
    this.body = new NpcBody(state, grid, NPCS[NPC.danilo].walkSpeed, FACINGS[0])
    this.body.placeAt(gate)
    this.body.turnTo(FACINGS[0])
    state.outside = false
  }

  get active(): boolean {
    return this.phase !== 'away'
  }

  /** Comes in at the gate and heads for the first stop, then each in turn. */
  start(stops: readonly DaniloStop[]): void {
    if (this.active || stops.length === 0) return
    this.stops = stops
    this.next = 0
    this.body.placeAt(this.gate)
    this.state.outside = true
    this.walkTo(this.stops[0]!)
  }

  update(deltaMs: number, now: number): DaniloEvent {
    switch (this.phase) {
      case 'away':
        return null
      case 'walking': {
        if (!this.body.walk(deltaMs)) return null
        const stop = this.stops[this.next]!
        this.phase = 'atStop'
        this.leaveAt = now + stop.pauseMs
        this.body.face(stop.faces)
        return stop.kind
      }
      case 'atStop': {
        if (now < this.leaveAt) return null
        this.next++
        const stop = this.stops[this.next]
        if (stop) this.walkTo(stop)
        else {
          this.phase = 'out'
          this.body.setOff([this.gate])
        }
        return null
      }
      case 'out': {
        if (!this.body.walk(deltaMs)) return null
        this.phase = 'away'
        this.state.outside = false
        return 'gone'
      }
    }
  }

  private walkTo(stop: DaniloStop): void {
    this.phase = 'walking'
    this.body.setOff([stop.stand])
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
