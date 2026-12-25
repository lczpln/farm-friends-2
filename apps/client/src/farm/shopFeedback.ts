import type Phaser from 'phaser'
import type { GameAudio } from '../audio/GameAudio'
import type { BagPanel, BagPoint } from '../ui/BagPanel'
import type { FarmHud } from '../ui/FarmHud'
import { prefersReducedMotion } from '../ui/kit/feel'
import { playShopExchange, SHOP_EXCHANGE } from '../ui/kit/ShopExchange'

interface ExchangeParts {
  scene: Phaser.Scene
  audio: GameAudio
  bag: BagPanel
  hud: FarmHud
}

/**
 * The one show of every purchase and sale (Lucas 2026-12-25), only after a successful reply and with the doc already
 * moved on. The cell is captured at submission, before a sold stack disappears; without one (the sheet closed
 * meanwhile) only the amount shows.
 */
export function shopFeedback(
  { scene, audio, bag, hud }: ExchangeParts,
  cell: BagPoint | undefined,
  itemId: string,
  total: number,
  buy: boolean,
) {
  const change = buy ? -total : total
  if (!cell) return hud.showChange(change)
  const row = bag.tradeRow
  bag.tradeDone()
  if (!buy && !prefersReducedMotion()) hud.rollNextRiseOver(SHOP_EXCHANGE.roll)
  playShopExchange(scene, {
    audio,
    buy,
    itemId,
    onChange: () => hud.showChange(change, row),
    coin: hud.coinCentre(),
    cell,
    bag: bag.buttonMouth(),
    pulseCell: () => bag.pulseCell(cell, itemId),
    pulseBag: () => bag.pulseButton(),
    pulseBalance: () => hud.pulseCoin(),
  })
}
