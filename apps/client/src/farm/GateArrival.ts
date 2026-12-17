import { doorCentre, vec2, type MapDoor, type Vec2 } from '@ff2/shared'
import type Phaser from 'phaser'
import { SOUND } from '../constants/audio'
import { VISIT_ARRIVAL } from '../constants/friends'

/** What the arrival needs from the farm scene. */
export interface GateArrivalParts {
  scene: Phaser.Scene
  /** The gate's pieces (the door's posts and boards). */
  gates: readonly Phaser.GameObjects.Image[]
  door: MapDoor
  /** Where the visitor stands on arrival (the farm's entrance). */
  spawn: Vec2
  play(id: string): void
  walkTo(u: number, v: number): void
}

/**
 * A visitor comes onto a friend's farm through the gate (#168): the gate squashes as it opens, to its sound, and the
 * visitor steps in from the entrance, away from the gate, so they walk in facing the farm.
 */
export function playGateArrival(parts: GateArrivalParts): void {
  const { scene, gates, door, spawn } = parts
  parts.play(SOUND.gate)
  for (const gate of gates) {
    const scaleX = gate.scaleX
    scene.tweens.add({
      targets: gate,
      scaleX: { from: scaleX * VISIT_ARRIVAL.gateSquashX, to: scaleX },
      duration: VISIT_ARRIVAL.gateMs,
      ease: 'Back.easeOut',
    })
  }
  const inward = stepInFrom(doorCentre(door, vec2()), spawn, VISIT_ARRIVAL.stepInTiles)
  parts.walkTo(inward.x, inward.y)
}

/** The point `tiles` further from the gate than the entrance, on the line from the gate through it. */
export function stepInFrom(gate: Vec2, entrance: Vec2, tiles: number): Vec2 {
  const dx = entrance.x - gate.x
  const dy = entrance.y - gate.y
  const length = Math.hypot(dx, dy)
  if (length === 0) return vec2(entrance.x, entrance.y)
  return vec2(entrance.x + (dx / length) * tiles, entrance.y + (dy / length) * tiles)
}
