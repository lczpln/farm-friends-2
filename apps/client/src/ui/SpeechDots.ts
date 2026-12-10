import type Phaser from 'phaser'
import { SPEECH_DOTS } from '../constants/entry'
import { BUBBLE_PAPER_COLOURS } from '../constants/interaction'
import { PAPER_PANEL_CORNER, PAPER_PANEL_KEY } from '../constants/ui'
import { createPaperPanelTexture } from './paperPanelTexture'

/**
 * A small paper bubble with three ink dots over whoever is speaking (critic r1 on the farm-creation talk): it says who
 * the line belongs to at a glance. The dots bob one after another while the line types out; the bubble hides when it
 * is all shown. Drawn in code on the provisional paper panel, like the other paper bubbles.
 */
export class SpeechDots {
  private readonly container: Phaser.GameObjects.Container
  private readonly dots: Phaser.GameObjects.Arc[] = []
  private readonly bobs: Phaser.Tweens.Tween[] = []

  constructor(scene: Phaser.Scene, depth: number) {
    if (!scene.textures.exists(PAPER_PANEL_KEY)) createPaperPanelTexture(scene, PAPER_PANEL_KEY)
    const { width, height, dotRadius, dotGap } = SPEECH_DOTS
    const corner = PAPER_PANEL_CORNER
    const paper = scene.add.nineslice(0, 0, PAPER_PANEL_KEY, undefined, width, height, corner, corner, corner, corner)
    const parts: Phaser.GameObjects.GameObject[] = [paper]
    for (let n = 0; n < SPEECH_DOTS.count; n++) {
      const x = (n - (SPEECH_DOTS.count - 1) / 2) * dotGap
      const dot = scene.add.circle(x, 0, dotRadius, BUBBLE_PAPER_COLOURS.outline)
      this.dots.push(dot)
      parts.push(dot)
      this.bobs.push(
        scene.tweens.add({
          targets: dot,
          y: -SPEECH_DOTS.bobPx,
          duration: SPEECH_DOTS.bobMs,
          delay: n * SPEECH_DOTS.staggerMs,
          yoyo: true,
          repeat: -1,
          repeatDelay: SPEECH_DOTS.restMs,
          ease: 'Sine.easeInOut',
          paused: true,
        }),
      )
    }
    this.container = scene.add.container(0, 0, parts).setDepth(depth).setVisible(false)
  }

  /** Shows the bubble with its bottom at (x, bottom), dots bobbing. */
  showAt(x: number, bottom: number): void {
    this.container.setPosition(Math.round(x), Math.round(bottom - SPEECH_DOTS.height / 2)).setVisible(true)
    for (const bob of this.bobs) bob.restart()
  }

  hide(): void {
    this.container.setVisible(false)
    for (const bob of this.bobs) bob.pause()
    for (const dot of this.dots) dot.setY(0)
  }
}
