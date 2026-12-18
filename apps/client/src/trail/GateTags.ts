import { doorCentre, farmOfGateDoor, tileToWorld, vec2, type GameMap, type TrailGate, type Vec2 } from '@ff2/shared'
import type Phaser from 'phaser'
import { DEPTH } from '../constants/depth'
import { GATE_TAG } from '../constants/trail'
import { GateTag } from './GateTag'

interface PlacedTag {
  tag: GateTag
  /** The gate's middle on the ground (tiles). */
  at: Vec2
  farm: string
}

/**
 * The living name tags over every neighbour's gate on the trail (#337): each springs up as the farmer walks up to its
 * gate and folds as they walk on, so a long trail never reads as a wall of labels; the nearest stands a little higher.
 */
export class GateTags {
  private readonly tags: PlacedTag[] = []

  constructor(scene: Phaser.Scene, map: GameMap, gates: readonly TrailGate[]) {
    for (const door of map.doors) {
      const farm = farmOfGateDoor(door.name)
      const gate = farm === null ? undefined : gates.find((candidate) => candidate.farm === farm)
      if (!gate) continue
      const at = doorCentre(door)
      const foot = tileToWorld(at.x, at.y, vec2())
      const tag = new GateTag(scene, gate, foot.x, foot.y - GATE_TAG.liftPx, DEPTH.names)
      this.tags.push({ tag, at, farm: gate.farm })
    }
  }

  /** The farms whose tags are up (scripted checks). */
  get shownFarms(): string[] {
    return this.tags.filter(({ tag }) => tag.isShown).map(({ farm }) => farm)
  }

  update(farmer: Vec2, bubblesOpen: boolean, timeMs: number): void {
    let nearest: PlacedTag | undefined
    let nearestDistance = Infinity
    for (const placed of this.tags) {
      const distance = this.distance(placed, farmer)
      if (distance < nearestDistance) {
        nearestDistance = distance
        nearest = placed
      }
    }
    for (const placed of this.tags) {
      placed.tag.update(this.distance(placed, farmer), placed === nearest, bubblesOpen, timeMs)
    }
  }

  private distance(placed: PlacedTag, farmer: Vec2): number {
    return Math.hypot(placed.at.x - farmer.x, placed.at.y - farmer.y)
  }
}
