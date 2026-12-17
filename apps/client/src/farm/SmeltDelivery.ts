import type { ItemStack } from '@ff2/shared'
import type Phaser from 'phaser'
import { SOUND } from '../constants/audio'
import { SMELT_TEXT } from '../constants/forge'
import { FEEL } from '../constants/ui'

export interface SmeltDeliveryParts {
  /** Bars Dona Cida left at 05:00 that the owner was not told of yet (`doc.forge.smelted`). */
  smelted: () => readonly ItemStack[]
  /** The owner was told (`readSmelt`). */
  read: () => void
  /** A toast with the bar's icon. */
  say: (text: string, iconId: string) => void
  play: (soundId: string) => void
  /** The Bolsa button hops and wears its green pip. */
  pulseBag: () => void
}

/**
 * The bars smelted at Dona Cida's forge (#173) come into the Bolsa with the farm's tick after 05:00; once the farm is
 * shown the owner is told: "Dona Cida deixou 3 barras de cobre na sua Bolsa", one toast per metal, one after another.
 */
export class SmeltDelivery {
  constructor(
    private readonly scene: Phaser.Scene,
    private readonly parts: SmeltDeliveryParts,
  ) {}

  /** Each frame once the map is in. */
  update(): void {
    const came = this.parts.smelted()
    if (came.length === 0) return
    const told = came.map((stack) => ({ ...stack }))
    this.parts.read()
    told.forEach((stack, i) => {
      this.scene.time.delayedCall(i * (FEEL.toastMs + FEEL.toastFadeMs), () => {
        this.parts.play(SOUND.itemIn)
        this.parts.pulseBag()
        this.parts.say(SMELT_TEXT.delivered(stack.qty, stack.itemId), stack.itemId)
      })
    })
  }
}
