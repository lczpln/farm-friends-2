import type { NpcId } from '@ff2/shared'
import type Phaser from 'phaser'
import { FRIEND_PORTRAIT } from '../constants/friends'
import { FARMER_PIN, SPEECH_PORTRAIT_RADIUS } from '../constants/ui'
import { ensureRingedDisc } from './headPortrait'
import { npcHead } from './letter/npcHead'

/** The speaker's head for the speech box: the mailbox's crop, hat and all, at its own size. */
export async function speechHead(scene: Phaser.Scene, id: NpcId): Promise<string | undefined> {
  try {
    // Stamp at native density and display at 2x, keeping the hat and glasses sharp.
    return await npcHead(scene, id, Math.round(SPEECH_PORTRAIT_RADIUS / 2), FARMER_PIN.portraitFocusBelowHead)
  } catch {
    // A failed bake must not delay the dialogue or its controls.
    return undefined
  }
}

/** The disc and head share the box's lifetime, coordinates and visibility. */
export function addSpeechPortrait(scene: Phaser.Scene, key: string, advance: () => void) {
  const radius = SPEECH_PORTRAIT_RADIUS
  const { ring, colours } = FRIEND_PORTRAIT
  const discKey = 'dialogo-retrato-fundo'
  ensureRingedDisc(scene, discKey, radius + ring, ring, { ring: colours.ring, fill: colours.backdrop })
  const disc = scene.add.image(0, 0, discKey).setScrollFactor(0)
  disc.setInteractive({ useHandCursor: true }).on('pointerup', advance)
  const head = scene.add
    .image(0, 0, key)
    .setScrollFactor(0)
    .setDisplaySize(radius * 2, radius * 2)
  return {
    disc,
    head,
    place(width: number, height: number) {
      const x = Math.round(width / 2 - radius - ring)
      const y = -Math.round(height / 2)
      disc.setPosition(x, y)
      head.setPosition(x, y)
    },
  }
}
