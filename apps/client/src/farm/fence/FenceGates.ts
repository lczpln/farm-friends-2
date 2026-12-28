import { FENCE_FRAME, fenceFoot, fenceKey, worldToTile, type Vec2 } from '@ff2/shared'
import { loudnessAt } from '../../audio/earshot'
import type { GameAudio } from '../../audio/GameAudio'
import { SOUND } from '../../constants/audio'
import { FENCE_GATE } from '../../constants/fence'
import type { FenceLayer, ShownRun } from './FenceLayer'

/** The gate's frames from shut to open. */
const SWING = [FENCE_FRAME.gate, FENCE_FRAME.gateHalf, FENCE_FRAME.gateOpen] as const
const OPEN = SWING.length - 1

interface Swing {
  /** The frame shown now. */
  step: number
  opens: boolean
  /** When the leaf moves again (scene ms). */
  nextAt: number
}

/**
 * The decoration fence's gates open by themselves for whoever comes near, player, friend or Danilo, and close behind
 * them. Looks only: a gate never stops anybody.
 */
export class FenceGates {
  private readonly swings = new Map<string, Swing>()

  constructor(
    private readonly layer: FenceLayer,
    private readonly audio: GameAudio,
  ) {}

  /** How far a gate stands open: 0 shut, 2 open (scripted checks). */
  stepOf(key: string): number {
    return this.swings.get(key)?.step ?? 0
  }

  /** `feet` are world px, `ear` is where the player stands (tiles). */
  update(now: number, feet: readonly Vec2[], ear: Vec2): void {
    const { gates } = this.layer
    if (gates.length === 0) {
      this.swings.clear()
      return
    }
    const near = feet.map(({ x, y }) => worldToTile(x, y, { x: 0, y: 0 }))
    for (const gate of gates) this.swing(gate, now, near, ear)
  }

  private swing(gate: ShownRun, now: number, feet: readonly Vec2[], ear: Vec2): void {
    const key = fenceKey(gate.run)
    const swing = this.swings.get(key) ?? { step: 0, opens: false, nextAt: 0 }
    this.swings.set(key, swing)
    const at = fenceFoot(gate.run)
    const reach = swing.opens ? FENCE_GATE.closeTiles : FENCE_GATE.openTiles
    const opens = feet.some((foot) => Math.hypot(foot.x - at.x, foot.y - at.y) <= reach)
    if (opens !== swing.opens) {
      swing.opens = opens
      if (opens) this.audio.play(SOUND.gate, 0, FENCE_GATE.loudness * loudnessAt(at, ear))
    }
    if (swing.step !== (opens ? OPEN : 0) && now >= swing.nextAt) {
      swing.step += opens ? 1 : -1
      swing.nextAt = now + FENCE_GATE.halfMs
    }
    const frame = SWING[swing.step]![gate.run.dir]
    if (gate.image.frame.name === frame) return
    gate.image.setFrame(frame)
    // The leaf's shadow follows it, but only where it comes to rest: each change bakes the farm's shadows again.
    if (swing.step === 0 || swing.step === OPEN) this.layer.castShadow(gate)
  }
}
