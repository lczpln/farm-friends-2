import type Phaser from 'phaser'
import { RECONNECT_AFTER_MS } from '../constants/net'

/** Whoever must be dressed before a map is shown. */
export interface Dressed {
  readonly sprite: Phaser.GameObjects.Sprite
  /** Settles once the look asked for last is on the sprite. */
  readonly ready: Promise<void>
  /** Asks for the same look again. */
  dressAgain(): void
}

/**
 * Rejoining after suspension can succeed before the layer requests recover. Keep the map covered
 * and retry the same outfit on the scene clock (cancelled on shutdown), without rejoining the room.
 */
export async function waitForDressed(
  figure: Dressed,
  loading: { offline(): void; retrying(): void },
  /** What else must be there with them (a horse). */
  along?: () => Promise<unknown> | undefined,
): Promise<void> {
  const { sprite } = figure
  const { scene } = sprite
  while (sprite.active) {
    const attempt = figure.ready
    try {
      await Promise.all([attempt, along?.()])
      if (figure.ready === attempt) return
    } catch (error) {
      if (!sprite.active || figure.ready !== attempt) continue
      console.error('[figure] retrying the layers of a look', error)
      loading.offline()
      await new Promise<void>((resolve) => scene.time.delayedCall(RECONNECT_AFTER_MS, resolve))
      if (!sprite.active || figure.ready !== attempt) continue
      loading.retrying()
      figure.dressAgain()
    }
  }
}
