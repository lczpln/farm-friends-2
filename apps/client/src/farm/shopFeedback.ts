import type Phaser from 'phaser'
import type { GameAudio } from '../audio/GameAudio'
import type { BagPanel, BagPoint } from '../ui/BagPanel'
import type { FarmHud } from '../ui/FarmHud'
import { playShopExchange, SHOP_EXCHANGE } from '../ui/kit/ShopExchange'
import { FEEL } from '../constants/ui'

interface ExchangeParts {
  scene: Phaser.Scene
  audio: GameAudio
  bag: BagPanel
  hud: FarmHud
}

/**
 * Only after a successful reply. The cell is captured at submission, before a sold stack disappears; without one (the
 * sheet closed meanwhile) only the amount shows.
 */
export function shopFeedback(
  { scene, audio, bag, hud }: ExchangeParts,
  cell: BagPoint | undefined,
  itemId: string,
  total: number,
  buy: boolean,
) {
  const showChange = () => hud.showChange(buy ? -total : total)
  if (!cell) return showChange()
  const done = bag.beginExchange(cell)
  if (!buy && !window.matchMedia('(prefers-reduced-motion: reduce)').matches)
    hud.rollNextRiseOver({ delayMs: SHOP_EXCHANGE.paidMs, durationMs: FEEL.countUpMs })
  playShopExchange(scene, {
    onDone: done,
    audio,
    buy,
    itemId,
    onChange: showChange,
    coin: hud.coinCentre(),
    cell,
    bag: bag.buttonMouth(),
    pulseCell: () => bag.pulseCell(cell, itemId),
    pulseBag: () => bag.pulseButton(),
    pulseBalance: () => hud.pulseCoin(),
  })
}
