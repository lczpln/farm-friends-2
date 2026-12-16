import type Phaser from 'phaser'
import { FIGURE_COMING_FEEL } from '../constants/worldFeel'
import type { RemoteFigure } from './RemoteFarmers'

/** Raises a puff of dust on a ground point (tiles) at this scale. */
export type PuffAt = (u: number, v: number, scale: number) => void

/**
 * How another player comes onto the map and goes (FIGURE_COMING_FEEL): a pop from the feet in a ring of dust, and a
 * shrink back into it. RemoteFarmers calls it only for figures that come or go while the map is on screen.
 */
export class FigureComings {
  /** The grow or shrink running on each figure, so leaving mid-arrival takes over from it. */
  private readonly running = new WeakMap<RemoteFigure, Phaser.Tweens.Tween>()

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly puff: PuffAt,
  ) {}

  /**
   * The figure pops up once its look is baked (before that it shows nothing, and would pop unseen); its name waits for
   * it, never floating over empty ground.
   */
  arrive(figure: RemoteFigure): void {
    const { fromScale, ms, ease } = FIGURE_COMING_FEEL.arrive
    figure.scaleTo(fromScale)
    figure.hideName()
    void figure.ready.then(() => {
      if (figure.gone) return
      figure.showName()
      this.puffsRound(figure)
      this.scaleTween(figure, fromScale, 1, ms, ease)
    })
  }

  /** The figure's name goes at once, the figure shrinks into its dust, then `done` frees it. */
  leave(figure: RemoteFigure, done: () => void): void {
    const { toScale, ms, ease } = FIGURE_COMING_FEEL.leave
    figure.hideName()
    this.puffsRound(figure)
    this.scaleTween(figure, figure.sprite.scaleX, toScale, ms, ease, done)
  }

  private scaleTween(
    figure: RemoteFigure,
    from: number,
    to: number,
    ms: number,
    ease: string,
    done?: () => void,
  ): void {
    this.running.get(figure)?.stop()
    const tween = this.scene.tweens.addCounter({
      from,
      to,
      duration: ms,
      ease,
      onUpdate: (tween) => {
        if (!figure.gone) figure.scaleTo(tween.getValue() ?? to)
      },
      onComplete: () => done?.(),
    })
    this.running.set(figure, tween)
  }

  private puffsRound(figure: RemoteFigure): void {
    const { count, spreadTiles, scale } = FIGURE_COMING_FEEL.puffs
    const { x, y } = figure.ground
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2
      this.puff(x + Math.cos(angle) * spreadTiles, y + Math.sin(angle) * spreadTiles, scale)
    }
  }
}
