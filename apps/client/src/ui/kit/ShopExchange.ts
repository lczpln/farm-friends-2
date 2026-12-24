import type Phaser from 'phaser'
import type { GameAudio } from '../../audio/GameAudio'
import { SOUND } from '../../constants/audio'
import { BAG_LAYER, COIN_ICON, UI_DEPTH } from '../../constants/ui'
import { CoinPill } from '../hud/CoinPill'
import { addIcon } from '../icons'
import type { ScreenPoint } from './FlyingIcons'

export const SHOP_EXCHANGE = { buyMs: 1050, sellMs: 1290, paidMs: 758 } as const

const PAYMENT_MS = 850
const REDUCED_MS = 500
const FLIGHT_DEPTH = UI_DEPTH + BAG_LAYER.flyingIcon
const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

function changeAlpha(elapsed: number, duration: number, buy: boolean): number {
  return Math.max(0, Math.min(1, elapsed / (buy ? 75 : 35), (duration - elapsed) / (buy ? 140 : 65)))
}

/**
 * The signed amount under the balance, for money that moves outside a `playShopExchange` trade: whatever paid or
 * earned it has its own flights and sounds. Returns how to take it away early. Call it through `FarmHud.showChange`.
 */
export function showBalanceChange(scene: Phaser.Scene, delta: number, coinX: number): () => void {
  if (delta === 0) return () => {}
  const change = CoinPill.change(scene, delta, FLIGHT_DEPTH + 1, coinX)
  if (reducedMotion()) {
    const timer = scene.time.delayedCall(REDUCED_MS, () => change.destroy())
    return () => {
      timer.remove()
      change.destroy()
    }
  }
  change.setAlpha(0)
  const clock = { ms: 0 }
  const tween = scene.tweens.add({
    targets: clock,
    ms: PAYMENT_MS,
    duration: PAYMENT_MS,
    onUpdate: () => change.setAlpha(changeAlpha(clock.ms, PAYMENT_MS, delta < 0)),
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
  total: number
  audio: GameAudio
  coin: ScreenPoint
  cell: ScreenPoint
  bag: ScreenPoint
  pulseCell: () => void
  pulseBalance: () => void
  pulseBag: () => void
  onChange?: () => void
  onDone?: () => void
}

function fit(value: number, size: number, half: number): number {
  const edge = Math.ceil(half) + 4
  return Math.round(Math.max(edge, Math.min(size - edge, value)))
}

/** A confirmed trade, always over the open sheet. One clock keeps the pulses and receipt in sync with the arcs. */
export function playShopExchange(scene: Phaser.Scene, opts: ShopExchangeOptions): () => void {
  const { buy, cell, coin, bag } = opts
  const reduce = reducedMotion()
  const duration = reduce ? REDUCED_MS : buy ? SHOP_EXCHANGE.buyMs : SHOP_EXCHANGE.sellMs
  const trade = buy ? 435 : 385
  const paid = buy || reduce ? 0 : SHOP_EXCHANGE.paidMs
  const changeMs = buy ? PAYMENT_MS : duration - paid
  const depth = FLIGHT_DEPTH
  const change = CoinPill.change(scene, buy ? -opts.total : opts.total, depth + 1, coin.x)
  const parts: Phaser.GameObjects.GameObject[] = []
  const draw: ((ms: number) => void)[] = []

  function arc(
    id: string,
    from: ScreenPoint,
    to: ScreenPoint,
    start: number,
    ms: number,
    size: number,
    lift: number,
    bend: number,
  ) {
    const image = addIcon(scene, 0, 0, id).setDepth(depth).setScrollFactor(0).setVisible(false)
    parts.push(image)
    draw.push((time) => {
      const p = (time - start) / ms
      image.setVisible(p >= 0 && p < 1)
      if (!image.visible) return
      const curve = 4 * p * (1 - p)
      const x = from.x + (to.x - from.x) * p + curve * bend
      const y = from.y + (to.y - from.y) * p - curve * lift
      const side = size * (0.6 + 0.46 * curve + (id === COIN_ICON ? 0 : 0.15 * (buy ? 1 - p : p)))
      image
        .setScale(side / image.width)
        .setPosition(fit(x, scene.scale.width, side / 2), fit(y, scene.scale.height, side / 2))
    })
  }

  if (!reduce) {
    const lift = Math.min(53, Math.max(14, Math.min(coin.y, cell.y) - 14))
    for (let i = 0; i < 3; i++)
      arc(
        COIN_ICON,
        buy ? coin : cell,
        buy ? cell : coin,
        (buy ? 0 : trade) + i * 45,
        365,
        28,
        lift + i * 4,
        (i - 1) * 10,
      )
    arc(
      opts.itemId,
      buy ? cell : bag,
      buy ? bag : cell,
      buy ? trade : 0,
      buy ? 455 : trade,
      44,
      Math.min(54, Math.abs(bag.y - cell.y) * 0.18),
      Math.min(92, (bag.x - cell.x) * 0.31),
    )
    for (let i = 0; i < 6; i++) {
      const angle = (i * Math.PI) / 3 + 0.27
      const bit = scene.add
        .rectangle(0, 0, 4, 4, 0xfff9cd)
        .setStrokeStyle(1, 0xffc54c)
        .setScrollFactor(0)
        .setDepth(depth)
        .setVisible(false)
      parts.push(bit)
      draw.push((time) => {
        const p = (time - trade) / 215
        bit.setVisible(p >= 0 && p < 1)
        if (!bit.visible) return
        bit
          .setPosition(Math.round(cell.x + Math.cos(angle) * 23 * p), Math.round(cell.y + Math.sin(angle) * 23 * p))
          .setAlpha(Math.min(1, 2 * (1 - p)))
      })
    }
  }

  let changed = false
  let arrived = false
  let stowed = false
  const clock = { ms: 0 }
  function update() {
    const { ms } = clock
    for (const paint of draw) paint(ms)
    change.setAlpha(reduce ? 1 : changeAlpha(ms - paid, changeMs, buy))
    if (!reduce && !arrived && ms >= trade) {
      arrived = true
      opts.pulseCell()
    }
    if (!changed && ms >= paid) {
      changed = true
      opts.audio.play(buy ? SOUND.buy : SOUND.coin)
      if (!reduce) opts.pulseBalance()
      opts.onChange?.()
    }
    if (!reduce && !stowed && ms >= (buy ? 848 : 0)) {
      stowed = true
      opts.pulseBag()
    }
  }

  function clear() {
    change.destroy()
    for (const part of parts) part.destroy()
    parts.length = 0
  }
  const tween = scene.tweens.add({
    targets: clock,
    ms: duration,
    duration,
    onUpdate: update,
    onComplete: () => {
      clear()
      opts.onDone?.()
    },
  })
  update()
  return () => {
    tween.stop()
    clear()
  }
}
