import type Phaser from 'phaser'
import { ORDERS_FEEL } from '../constants/orders'

/** What bursts: how many specks, in which colours. */
export interface SpeckLook {
  readonly count: number
  readonly colours: readonly number[]
}

/** Specks of paper or ink burst from the rim of an oval in `on` (a ticket), sink a little and fade. */
export function burstSpecks(
  scene: Phaser.Scene,
  on: Phaser.GameObjects.Container,
  from: { x: number; y: number; halfWidth: number; halfHeight: number },
  look: SpeckLook,
): void {
  const { size, reach, ms } = ORDERS_FEEL.specks
  for (let i = 0; i < look.count; i++) {
    const angle = ((i + Math.random()) / look.count) * Math.PI * 2
    const [across, down] = [Math.cos(angle), Math.sin(angle)]
    const speck = scene.add.rectangle(
      Math.round(from.x + across * from.halfWidth),
      Math.round(from.y + down * from.halfHeight),
      i % 3 === 0 ? size.long : size.short,
      size.short,
      look.colours[i % look.colours.length],
    )
    on.add(speck)
    const far = reach.from + Math.random() * reach.more
    scene.tweens.add({
      targets: speck,
      x: Math.round(speck.x + across * far),
      y: Math.round(speck.y + down * far + reach.sink),
      duration: ms.fly + Math.random() * ms.more,
      ease: 'Quad.easeOut',
    })
    scene.tweens.add({
      targets: speck,
      alpha: 0,
      delay: ms.fadeAfter,
      duration: ms.fade,
      onComplete: () => speck.destroy(),
    })
  }
}
