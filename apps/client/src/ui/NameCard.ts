import type Phaser from 'phaser'
import { HUD_BOTTOM } from '../constants/hud'
import { LABEL_FONT_KEY, UI_DEPTH } from '../constants/ui'
import { NAME_CARD } from '../constants/worldFeel'
import { addPaperSlice, addScreenText } from './paperSlice'

/**
 * The name of the place just entered, as a title moment: dark text on a paper plank centred under the HUD, sliding
 * down into place, staying a moment, then sliding back up and away.
 */
export function showNameCard(scene: Phaser.Scene, name: string, delayMs = 0): void {
  const text = addScreenText(scene, LABEL_FONT_KEY, name).setDepth(UI_DEPTH + 9)
  const width = text.width + NAME_CARD.padding * 2
  const left = Math.round((scene.scale.width - width) / 2)
  const top = HUD_BOTTOM + NAME_CARD.gap
  const panel = addPaperSlice(scene, width, NAME_CARD.height, UI_DEPTH + 8).setPosition(left, top)
  text.setPosition(left + NAME_CARD.padding, Math.round(top + (NAME_CARD.height - text.height) / 2))
  const parts = [panel, text]
  for (const part of parts) part.setAlpha(0).setY(part.y - NAME_CARD.slide)
  scene.tweens.chain({
    targets: parts,
    tweens: [
      { alpha: 1, y: `+=${NAME_CARD.slide}`, duration: NAME_CARD.slideMs, delay: delayMs, ease: 'Back.Out' },
      { alpha: 0, y: `-=${NAME_CARD.slide}`, duration: NAME_CARD.slideMs, delay: NAME_CARD.showMs, ease: 'Quad.In' },
    ],
    onComplete: () => {
      for (const part of parts) part.destroy()
    },
  })
}
