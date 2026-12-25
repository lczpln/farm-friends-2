import type Phaser from 'phaser'
import type { GameAudio } from '../../audio/GameAudio'
import { SOUND } from '../../constants/audio'
import { BAG_LAYER, COIN_ICON, UI_DEPTH } from '../../constants/ui'
import { CoinPill } from '../hud/CoinPill'
import { addIcon } from '../icons'
import { prefersReducedMotion, type CountTiming } from './feel'
import type { ScreenPoint } from './FlyingIcons'

/** When the first coin of a sale lands on the balance. */
const PAID_MS = 330

/**
 * What flies over the sheet in a trade (Lucas 2026-12-25, "na hora e somando"), in ms from the server's answer and px.
 * The sheet has already moved on underneath, so nothing here holds a button.
 */
export const SHOP_EXCHANGE = {
  coin: { count: 3, everyMs: 40, size: 28, grow: { from: 0.7, by: 0.4 } },
  /** A sale's coins come out as the item is nearly gone, and enter the balance from its left: the amount hangs under it. */
  sale: {
    coinsLeaveMs: 60,
    coinMs: PAID_MS - 60,
    itemMs: 110,
    swell: 1.3,
    swellShare: 0.3,
    side: { x: 62, y: 22, step: 6 },
  },
  buy: {
    coinMs: 280,
    spread: 14,
    lift: { min: 14, max: 40, step: 4 },
    item: { ms: 330, size: 44, grow: { from: 0.75, by: 0.35 }, lift: 26 },
  },
  sparks: { count: 6, ms: 190, reach: 26, size: 4, turn: 0.27, fill: 0xfff9cd, rim: 0xffc54c },
  /** The balance rolls up as the coins land. */
  roll: { delayMs: PAID_MS, durationMs: 220 } satisfies CountTiming,
} as const

/** How long the signed amount stays: the eye is on the thing paid for first (critic). */
const CHANGE_MS = 1250
const FLIGHT_DEPTH = UI_DEPTH + BAG_LAYER.flyingIcon

function changeAlpha(elapsed: number, duration: number, buy: boolean): number {
  return Math.max(0, Math.min(1, elapsed / (buy ? 75 : 35), (duration - elapsed) / (buy ? 140 : 65)))
}

/** The signed amount under the balance. Returns how to take it away early. Call it through `FarmHud.showChange`. */
export function showBalanceChange(scene: Phaser.Scene, delta: number, coinX: number): () => void {
  if (delta === 0) return () => {}
  const change = CoinPill.change(scene, delta, FLIGHT_DEPTH + 1, coinX)
  if (prefersReducedMotion()) {
    const timer = scene.time.delayedCall(CHANGE_MS, () => change.destroy())
    return () => {
      timer.remove()
      change.destroy()
    }
  }
  change.setAlpha(0)
  const clock = { ms: 0 }
  const tween = scene.tweens.add({
    targets: clock,
    ms: CHANGE_MS,
    duration: CHANGE_MS,
    onUpdate: () => change.setAlpha(changeAlpha(clock.ms, CHANGE_MS, delta < 0)),
    onComplete: () => change.destroy(),
  })
  return () => {
    tween.stop()
    change.destroy()
  }
}

export interface ShopExchangeOptions {
  buy: boolean
  itemId: string
  audio: GameAudio
  coin: ScreenPoint
  cell: ScreenPoint
  bag: ScreenPoint
  pulseCell: () => void
  pulseBalance: () => void
  pulseBag: () => void
  /** The réis move: a purchase as it starts, a sale as the coins land. */
  onChange: () => void
}

/** 0 at both ends of a flight, 1 half way. */
const archOf = (share: number) => 4 * share * (1 - share)
/** Leaves slowly, arrives fast. */
const speedUp = (share: number) => share * share * (1.6 - 0.6 * share)
const between = (a: number, b: number, share: number) => a + (b - a) * share

/** A point of the bend from `from` to `to` pulled towards `by`. */
function bend(from: ScreenPoint, by: ScreenPoint, to: ScreenPoint, share: number): ScreenPoint {
  const along = (a: number, b: number, c: number) => between(between(a, b, share), between(b, c, share), share)
  return { x: along(from.x, by.x, to.x), y: along(from.y, by.y, to.y) }
}

type Draw = (ms: number) => void

/** One image of the show: `place` runs with the share of its time gone, and it is hidden before and after. */
function flying(
  image: Phaser.GameObjects.Image,
  startMs: number,
  ms: number,
  place: (share: number) => ScreenPoint & { size: number },
): Draw {
  return (now) => {
    const share = (now - startMs) / ms
    image.setVisible(share >= 0 && share < 1)
    if (!image.visible) return
    const { x, y, size } = place(share)
    image.setScale(size / image.width).setPosition(Math.round(x), Math.round(y))
  }
}

/** Where coin number `i` is, from the item sold to the balance or from the balance to the item bought. */
function coinPath({ buy, coin, cell }: ShopExchangeOptions, i: number): (share: number) => ScreenPoint {
  if (!buy) {
    const { side } = SHOP_EXCHANGE.sale
    const by = { x: Math.max(SHOP_EXCHANGE.coin.size / 2, coin.x - side.x - i * side.step), y: coin.y + side.y }
    return (share) => bend(cell, by, coin, speedUp(share))
  }
  const { lift, spread } = SHOP_EXCHANGE.buy
  const high = Math.min(lift.max, Math.max(lift.min, Math.min(coin.y, cell.y) - lift.min)) + i * lift.step
  return (share) => ({
    x: between(coin.x, cell.x, speedUp(share)) + archOf(share) * (i - 1) * spread,
    y: between(coin.y, cell.y, speedUp(share)) - archOf(share) * high,
  })
}

/** The item sold swells a touch and shrinks away in its cell; the item bought hops from its cell into the Bolsa. */
function itemFlight(image: Phaser.GameObjects.Image, { buy, cell, bag }: ShopExchangeOptions): Draw {
  if (!buy) {
    const { itemMs, swell, swellShare } = SHOP_EXCHANGE.sale
    return flying(image, 0, itemMs, (share) => {
      const size =
        share < swellShare
          ? between(1, swell, share / swellShare)
          : between(swell, 0, (share - swellShare) / (1 - swellShare))
      return { ...cell, size: image.width * size }
    })
  }
  const { ms, size, grow, lift } = SHOP_EXCHANGE.buy.item
  return flying(image, 0, ms, (share) => ({
    x: between(cell.x, bag.x, share * share),
    y: between(cell.y, bag.y, share * share) - archOf(share) * lift,
    size: size * (grow.from + grow.by * archOf(share)),
  }))
}

/** Sparks jump out of the cell as the trade is done. */
function sparkle(scene: Phaser.Scene, cell: ScreenPoint): { bits: Phaser.GameObjects.Rectangle[]; draw: Draw } {
  const { count, ms, reach, size, turn, fill, rim } = SHOP_EXCHANGE.sparks
  const bits = Array.from({ length: count }, () =>
    scene.add
      .rectangle(cell.x, cell.y, size, size, fill)
      .setStrokeStyle(1, rim)
      .setScrollFactor(0)
      .setDepth(FLIGHT_DEPTH),
  )
  const draw: Draw = (now) => {
    const share = now / ms
    bits.forEach((bit, i) => {
      const angle = (i * Math.PI * 2) / count + turn
      bit
        .setVisible(share < 1)
        .setPosition(
          Math.round(cell.x + Math.cos(angle) * reach * share),
          Math.round(cell.y + Math.sin(angle) * reach * share),
        )
        .setAlpha(Math.max(0, Math.min(1, 2 * (1 - share))))
    })
  }
  return { bits, draw }
}

/** A confirmed trade, over a sheet that already shows what is true now. One clock keeps the pulses with the flights. */
export function playShopExchange(scene: Phaser.Scene, opts: ShopExchangeOptions): void {
  const { buy, audio } = opts
  const paid = () => {
    audio.playInRow(buy ? SOUND.buy : SOUND.coin)
    opts.onChange()
  }
  if (prefersReducedMotion()) return paid()

  const icon = (id: string) => addIcon(scene, 0, 0, id).setDepth(FLIGHT_DEPTH).setScrollFactor(0).setVisible(false)
  const { count, everyMs, size, grow } = SHOP_EXCHANGE.coin
  const coinMs = buy ? SHOP_EXCHANGE.buy.coinMs : SHOP_EXCHANGE.sale.coinMs
  const leaveMs = buy ? 0 : SHOP_EXCHANGE.sale.coinsLeaveMs
  const lands = (i: number) => leaveMs + i * everyMs + coinMs
  const sparks = sparkle(scene, opts.cell)
  const item = icon(opts.itemId)
  const coins = Array.from({ length: count }, () => icon(COIN_ICON))
  const draws: Draw[] = [
    sparks.draw,
    itemFlight(item, opts),
    ...coins.map((image, i) => {
      const path = coinPath(opts, i)
      return flying(image, leaveMs + i * everyMs, coinMs, (share) => ({
        ...path(share),
        size: size * (grow.from + grow.by * archOf(share)),
      }))
    }),
  ]
  /** What happens once, in order of time. */
  const moments: { ms: number; run: () => void }[] = buy
    ? [
        { ms: 0, run: paid },
        { ms: 0, run: opts.pulseBalance },
        { ms: lands(0), run: opts.pulseCell },
        { ms: SHOP_EXCHANGE.buy.item.ms, run: opts.pulseBag },
      ]
    : [{ ms: lands(0), run: paid }, ...coins.map((_, i) => ({ ms: lands(i), run: opts.pulseBalance }))]
  const endMs = Math.max(lands(count - 1), ...moments.map(({ ms }) => ms))
  const clock = { ms: 0 }
  const update = () => {
    for (const draw of draws) draw(clock.ms)
    while (moments[0] && clock.ms >= moments[0].ms) moments.shift()!.run()
  }
  scene.tweens.add({
    targets: clock,
    ms: endMs,
    duration: endMs,
    onUpdate: update,
    onComplete: () => {
      update()
      for (const part of [item, ...coins, ...sparks.bits]) part.destroy()
    },
  })
  update()
}
