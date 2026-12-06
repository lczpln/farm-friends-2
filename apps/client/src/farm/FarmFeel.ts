import { COIN_ICON, FEEL, NOTICE_TEXT } from '../constants/ui'
import { SOUND } from '../constants/audio'
import type { GameAudio } from '../audio/GameAudio'
import type { GameFeedback } from '../state/GameFeedback'
import type { BagPanel } from '../ui/BagPanel'
import type { FarmHud } from '../ui/FarmHud'
import type { FlyingIcons, ScreenPoint } from '../ui/kit/FlyingIcons'
import type { Toast } from '../ui/kit/Toast'

/** Units of a harvest shown flying to the bag, at most. */
const MAX_HARVEST_FLYING = 3
/** Réis per flying coin in a payout burst (more réis, more coins, up to FEEL.maxCoinsFlying). */
const REIS_PER_COIN = 50

/**
 * The farm's game feel: turns feedback events into motion and sound (a harvest flies into the bag, Danilo's
 * payout flies coins into the réis with a notice). State itself is drawn by the widgets watching the store.
 */
export class FarmFeel {
  constructor(
    feedback: GameFeedback,
    private readonly parts: {
      flying: FlyingIcons
      toast: Toast
      hud: FarmHud
      bag: BagPanel
      audio: GameAudio
      /** Where payout coins start on the screen (the box, or the top of the screen when it is off screen). */
      payoutFrom: () => ScreenPoint
    },
  ) {
    feedback.on('harvested', (event) => this.harvested(event))
    feedback.on('paid', (event) => this.paid(event.reis))
  }

  private harvested(event: { itemId: string; qty: number; screenX: number; screenY: number }): void {
    const { flying, bag, audio } = this.parts
    let first = true
    flying.fly(
      event.itemId,
      { x: event.screenX, y: event.screenY },
      () => bag.buttonCentre(),
      Math.min(MAX_HARVEST_FLYING, event.qty),
      () => {
        bag.pulseButton()
        if (first) audio.play(SOUND.itemIn)
        first = false
      },
    )
  }

  private paid(reis: number): void {
    const { flying, toast, hud, audio } = this.parts
    toast.show(NOTICE_TEXT.payout(reis), COIN_ICON)
    audio.play(SOUND.sell)
    const coins = Math.max(1, Math.min(FEEL.maxCoinsFlying, Math.ceil(reis / REIS_PER_COIN)))
    flying.fly(
      COIN_ICON,
      this.parts.payoutFrom(),
      () => hud.coinCentre(),
      coins,
      () => {
        hud.pulseCoin()
        audio.play(SOUND.coin)
      },
    )
  }
}
