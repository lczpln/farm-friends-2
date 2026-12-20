import { PASSAGE_ROCK } from '@ff2/shared'
import type Phaser from 'phaser'
import { HUD_SCENE } from '../constants/entryArt'
import { DEPTH } from '../constants/depth'
import { HUD_FONT_KEY } from '../constants/entry'
import { MINE_TEXT, PASSAGE_BAR } from '../constants/mine'
import { FramedProgressBar } from '../ui/kit/FramedProgressBar'

/** Over the other players' names, under the bubbles. */
const BAR_DEPTH = DEPTH.names + 1

/**
 * Everyone's blows on the passage rock (#183): a slate frame with a cold blue fill, over the rock while anyone
 * hits it, sliding to each new count, and "3 batendo" above it while several do. Drawn in the world (`at` is its
 * middle), so it stays over the rock as the camera pans.
 */
export class PassageBar {
  private readonly root: Phaser.GameObjects.Container
  private readonly bar: FramedProgressBar
  private readonly hitters: Phaser.GameObjects.BitmapText
  /** The share drawn now, tweened towards the count. */
  private readonly fill = { share: 0 }
  /** The share the fill is heading for (the last count set). */
  private target = 0
  private shown = false

  constructor(
    private readonly scene: Phaser.Scene,
    at: { x: number; y: number },
  ) {
    this.bar = new FramedProgressBar(scene, 0, 0, HUD_SCENE.passageTrack, HUD_SCENE.passageFill)
    this.hitters = scene.add.bitmapText(0, -PASSAGE_BAR.hittersAbove, HUD_FONT_KEY, '').setOrigin(0.5, 1)
    this.root = scene.add
      .container(Math.round(at.x), Math.round(at.y), [this.bar, this.hitters])
      .setDepth(BAR_DEPTH)
      .setAlpha(0)
      .setVisible(false)
  }

  /** The blows so far and who is hitting now: shown while anyone hits, hidden when nobody does. */
  set(hits: number, hitters: number): void {
    const share = hits / PASSAGE_ROCK.hits
    if (share !== this.target) {
      this.target = share
      this.scene.tweens.killTweensOf(this.fill)
      this.scene.tweens.add({
        targets: this.fill,
        share,
        duration: PASSAGE_BAR.fillMs,
        ease: 'Quad.easeOut',
        onUpdate: () => this.bar.setProgress(this.fill.share),
      })
    }
    this.hitters.setText(hitters > 1 ? MINE_TEXT.hitters(hitters) : '')
    if (hitters > 0) this.show()
    else this.hide()
  }

  /** The rock broke: the bar goes with it. */
  hide(): void {
    if (!this.shown) return
    this.shown = false
    this.scene.tweens.killTweensOf(this.root)
    this.scene.tweens.add({
      targets: this.root,
      alpha: 0,
      duration: PASSAGE_BAR.fadeMs,
      onComplete: () => this.root.setVisible(false),
    })
  }

  destroy(): void {
    this.scene.tweens.killTweensOf(this.fill)
    this.root.destroy()
  }

  private show(): void {
    if (this.shown) return
    this.shown = true
    this.bar.setProgress(this.fill.share)
    this.scene.tweens.killTweensOf(this.root)
    this.root.setVisible(true).setScale(0.4).setAlpha(0)
    this.scene.tweens.add({
      targets: this.root,
      scale: 1,
      alpha: 1,
      duration: PASSAGE_BAR.appearMs,
      ease: 'Back.easeOut',
    })
  }
}
