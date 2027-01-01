import type Phaser from 'phaser'
import { FEEL } from '../../constants/ui'

type PaperPart = Phaser.GameObjects.GameObject &
  Phaser.GameObjects.Components.Transform &
  Phaser.GameObjects.Components.AlphaSingle

const opaque = () => 1

/** A small paper comes in: its parts, already in place, rise a little as they fade in. */
export function popIn<T extends PaperPart>(
  scene: Phaser.Scene,
  parts: readonly T[],
  restAlpha: (part: T) => number = opaque,
): void {
  for (const part of parts) {
    const home = part.y
    scene.tweens.killTweensOf(part)
    part.setAlpha(0).setY(home + FEEL.popOffset)
    scene.tweens.add({
      targets: part,
      y: home,
      alpha: restAlpha(part),
      duration: FEEL.popMs,
      ease: 'Quad.easeOut',
    })
  }
}

/** Ends what `popIn` started, before the parts are laid out somewhere else. */
export function stopPop<T extends PaperPart>(
  scene: Phaser.Scene,
  parts: readonly T[],
  restAlpha: (part: T) => number = opaque,
): void {
  for (const part of parts) {
    scene.tweens.killTweensOf(part)
    part.setAlpha(restAlpha(part))
  }
}
