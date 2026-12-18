import type { Biome } from '../account/biomes'
import { BIOME_SIGN_REPEAT_AFTER_MS } from './trailConstants'

/**
 * Decides when the hanging biome sign drops (#337): on entering a biome's stretch, and for a biome that already
 * showed only after the farmer has spent `BIOME_SIGN_REPEAT_AFTER_MS` in other biomes' stretches since (walking back
 * and forth across a border shows nothing new). The caller keeps one sign up at a time: when `enter` says to show,
 * the sign still hanging goes up at once and the new one drops.
 */
export class BiomeSignGate {
  private current: Biome | undefined
  private currentSince = 0
  /** Time spent in other biomes' stretches since each shown biome's sign last dropped (absent = never shown). */
  private readonly awayMs = new Map<Biome, number>()

  /** The farmer is in `biome` at `now` (ms). True when its sign should drop now. */
  enter(biome: Biome, now: number): boolean {
    if (biome === this.current) return false
    if (this.current) {
      const spent = now - this.currentSince
      for (const shown of this.awayMs.keys()) {
        if (shown !== this.current) this.awayMs.set(shown, (this.awayMs.get(shown) ?? 0) + spent)
      }
    }
    this.current = biome
    this.currentSince = now
    const away = this.awayMs.get(biome)
    if (away !== undefined && away < BIOME_SIGN_REPEAT_AFTER_MS) return false
    this.awayMs.set(biome, 0)
    return true
  }
}
