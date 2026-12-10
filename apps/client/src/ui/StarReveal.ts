import type Phaser from 'phaser'
import { ICONS_KEY } from '../constants/entry'
import { STAR_REVEAL, UI_DEPTH } from '../constants/ui'
import { iconFrame } from './icons'
import type { ScreenPoint } from './kit/FlyingIcons'

/**
 * A harvest's stars as the server rolled them (audit 01, 3.2): a row over the plant, the stars popping in one by one,
 * holding, then rising and shrinking away. Pooled images; `onStar` runs as each star lands (its sound).
 */
export class StarReveal {
  private readonly pool: Phaser.GameObjects.Image[] = []
  private shownCount = 0

  constructor(private readonly scene: Phaser.Scene) {}

  /** Stars on show now (scripted checks). */
  get shown(): number {
    return this.shownCount
  }

  /** Shows `stars` stars centred on `at`; `onStar(i)` runs as star i pops. */
  reveal(stars: number, at: ScreenPoint, onStar: (index: number) => void = () => {}): void {
    const { step, everyMs, popScale, popMs, holdMs, rise, endScale, leaveMs, cutMs } = STAR_REVEAL
    const left = at.x - ((stars - 1) * step) / 2
    const lastPop = (stars - 1) * everyMs + popMs
    for (let i = 0; i < stars; i++) {
      const star = this.take()
        .setPosition(Math.round(left + i * step), Math.round(at.y))
        .setScale(popScale)
        .setAlpha(0)
        .setVisible(true)
      this.shownCount++
      this.scene.tweens.chain({
        targets: star,
        tweens: [
          {
            scale: 1,
            alpha: 1,
            delay: i * everyMs,
            duration: popMs,
            ease: 'Back.easeOut',
            onStart: () => onStar(i),
          },
          {
            // Rises and shrinks in full colour (a slow alpha fade turns muddy over the soil), then is cut.
            y: Math.round(at.y - rise),
            scale: endScale,
            delay: lastPop - (i * everyMs + popMs) + holdMs,
            duration: leaveMs,
            ease: 'Quad.easeIn',
          },
          {
            alpha: 0,
            duration: cutMs,
            onComplete: () => {
              star.setVisible(false)
              this.shownCount--
              this.pool.push(star)
            },
          },
        ],
      })
    }
  }

  private take(): Phaser.GameObjects.Image {
    return (
      this.pool.pop() ??
      this.scene.add
        .image(0, 0, ICONS_KEY, iconFrame(this.scene, STAR_REVEAL.icon))
        .setScrollFactor(0)
        .setDepth(UI_DEPTH + 9)
    )
  }
}
