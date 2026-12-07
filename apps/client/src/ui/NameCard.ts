import type Phaser from 'phaser'
import { LABEL_FONT_KEY, UI_DEPTH } from '../constants/ui'
import { NAME_CARD } from '../constants/worldFeel'
import { addPaperSlice, addScreenText } from './paperSlice'

/** The name of the place just entered, on a paper card that fades in, stays a moment and fades out. */
export function showNameCard(scene: Phaser.Scene, name: string, delayMs = 0): void {
  const text = addScreenText(scene, LABEL_FONT_KEY, name).setDepth(UI_DEPTH + 9)
  const width = text.width + NAME_CARD.padding * 2
  const left = Math.round((scene.scale.width - width) / 2)
  const top = Math.round(scene.scale.height * NAME_CARD.topShare)
  const panel = addPaperSlice(scene, width, NAME_CARD.height, UI_DEPTH + 8).setPosition(left, top)
  text.setPosition(left + NAME_CARD.padding, Math.round(top + (NAME_CARD.height - text.height) / 2))
  const parts = [panel, text]
  for (const part of parts) part.setAlpha(0)
  scene.tweens.chain({
    targets: parts,
    tweens: [
      { alpha: 1, duration: NAME_CARD.fadeMs, delay: delayMs },
      { alpha: 0, duration: NAME_CARD.fadeMs, delay: NAME_CARD.showMs },
    ],
    onComplete: () => {
      for (const part of parts) part.destroy()
    },
  })
}
