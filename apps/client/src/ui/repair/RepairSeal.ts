import type Phaser from 'phaser'
import { SOUND } from '../../constants/audio'
import { askButtonSound } from '../kit/buttonSounds'
import { DEPTH } from '../../constants/depth'
import { LABEL_FONT_KEY, PAPER_PANEL_CORNER, PAPER_PANEL_KEY } from '../../constants/ui'

/** Bottom anchored so the paper grows away from the roof, never over it. */
export class RepairSeal {
  private readonly group: Phaser.GameObjects.Container

  constructor(scene: Phaser.Scene, x: number, y: number, message: string) {
    const label = scene.add.bitmapText(0, -7, LABEL_FONT_KEY, message).setCenterAlign().setOrigin(0.5, 1)
    const c = PAPER_PANEL_CORNER
    const paper = scene.add
      .nineslice(0, 0, PAPER_PANEL_KEY, undefined, label.width + 24, label.height + 14, c, c, c, c)
      .setOrigin(0.5, 1)
    this.group = scene.add
      .container(Math.round(x), Math.round(y), [paper, label])
      .setDepth(DEPTH.names + 2)
      .setScale(0)
    askButtonSound(scene, SOUND.repairSeal)
  }

  update(age: number) {
    const scale = age < 200 ? (1.1 * age) / 200 : 1 + 0.1 * Math.max(0, (300 - age) / 100)
    this.group.setScale(scale).setAlpha(1 - Math.max(0, (age - 2500) / 250))
  }

  destroy() {
    this.group.destroy()
  }
}
