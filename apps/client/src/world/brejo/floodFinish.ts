import {
  BREJO_DECK,
  BREJO_PAD,
  TILE_HEIGHT,
  type BrejoTide,
  tideFront,
  marshGate,
  tileToWorld,
  vec2,
} from '@ff2/shared'

// Every observer sees the same diagonal, ending at the centre of the threshold tile.
export const threshold = tileToWorld(marshGate.x, marshGate.y, vec2())
export const frontY = (distance: number) => threshold.y - (distance * TILE_HEIGHT) / 2

// Only the rescued player sees the rush. The shared tide continues at its ordinary speed.
export const washOverMs = 1700
export const plankClearedMs = 330
const crestHeight = 106
const mapEndY = ((3 * BREJO_PAD + 2 * BREJO_DECK.length) * TILE_HEIGHT) / 2

export function finalWaterline(start: number, elapsed: number) {
  const t = Math.min(1, Math.max(0, elapsed / washOverMs))
  return start + (mapEndY + crestHeight - start) * t * (2 - t)
}

/** A single line for both the foam and the plank crop. After closing, continue across
 * the threshold at the shared speed until the server confirms the local rescue. */
export class FloodPass {
  private closesAt?: number
  private tilesPerMs = 0
  private rescueLine?: number
  y = 0
  cut = 0
  crest = false

  advance(tide: BrejoTide, now: number, rescueAge?: number): number {
    let front = tideFront(tide)
    if (tide.phase === 'rising' && this.closesAt !== tide.closesAtMs) {
      this.closesAt = tide.closesAtMs
      this.tilesPerMs = front / (tide.closesAtMs - now)
    }
    const crossing = tide.phase === 'high' && this.closesAt !== undefined
    if (crossing) front = (this.closesAt! - now) * this.tilesPerMs
    this.crest = tide.phase === 'rising' || crossing
    this.y = frontY(front)
    if (rescueAge !== undefined && this.crest) {
      this.rescueLine ??= this.y
      this.y = finalWaterline(this.rescueLine, rescueAge)
      front = ((threshold.y - this.y) * 2) / TILE_HEIGHT
    }
    // The leading foam breaks on either side of the line. Keep the crop under its opaque body.
    this.cut = this.y - (this.crest ? 11 : 0)
    return Math.max(0, front)
  }
}
