import Phaser from 'phaser'
import { MYSTERY_COLOUR } from '../../constants/shop'
import { HUD_FONT_KEY, NAME_FONT_KEY } from '../../constants/entry'
import { FRIENDS_SCENE } from '../../constants/entryArt'
import { BUBBLE_EMPTY } from '../../constants/interaction'
import { BAG_LAYER, COIN_ICON, LABEL_FONT_KEY, UI_DEPTH } from '../../constants/ui'
import type { BagAction, BagEntry, BagLine, BagPoint, BagView } from '../BagPanel'
import { addIcon } from '../icons'
import { prefersReducedMotion, pressFeel, shakeFeel } from '../kit/feel'
import { centreInkOn } from '../textInk'
import type { Deal } from './footerDeal'
import { QUOTE_CARD, seedCard, SEED_HERO_X, type SeedCardControl, type SeedQuote } from './seedCard'
import { receiptOf } from './shopModel'

/** Within the carpenter's 292 × 428 inner paper. The action stays on its baseline even without quantity. */
const middle = 146
const buttonY = 404
const buttonH = 46
const heroX = 54
const infoY = 323
const lineGap = 27
const stepW = 44
const stepX = { minus: 24, value: 68, plus: 112 }
export type QuantityPart = keyof typeof stepX
export type ShopTarget = QuantityPart | 'act' | 'info' | 'quick' | 'prev' | 'next'

export interface ShopReceipt {
  view: BagView
  entry?: BagEntry
  action?: BagAction
  name: string
  qty: number
  deal?: Deal
}

/** Only the paper receives input. Every target below uses the same local coordinates to draw and to hit-test. */
export class ShopControls {
  private readonly body: Phaser.GameObjects.Container
  private readonly header: Phaser.GameObjects.Container
  private readonly detail: Phaser.GameObjects.Container
  private readonly targets = new Map<ShopTarget, Phaser.GameObjects.Container>()
  private actionText?: Phaser.GameObjects.BitmapText
  private actionShake?: Phaser.Tweens.Tween
  private actionHomeX = middle
  private blink?: Phaser.Time.TimerEvent
  private coin?: BagPoint
  /** The quote's coin under an open seed card (#648): purchase coins fly from whichever coin shows. */
  private cardCoin?: BagPoint
  private card?: SeedCardControl
  /** The seed whose card is open, so a quantity change rebuilds it open; any other seed starts closed. */
  private openCardOf?: string
  private hasHero = false
  /** The hero's x: the Bolsa's seed card moves it left of the base time. */
  private heroAtX = heroX
  private headerKey = ''
  private detailKey = ''

  constructor(private readonly scene: Phaser.Scene) {
    this.body = scene.add
      .container()
      .setDepth(UI_DEPTH + BAG_LAYER.icon)
      .setScrollFactor(0)
      .setVisible(false)
    this.header = scene.add.container()
    this.detail = scene.add.container()
    this.body.add([this.header, this.detail])
  }

  layout(x: number, y: number, alpha: number) {
    this.body.setVisible(true).setPosition(x, y).setAlpha(alpha)
  }
  toggleInfo() {
    if (!this.card) return
    this.card.toggle()
    this.openCardOf = this.card.isOpen() ? this.detailItem : undefined
  }
  private detailItem?: string

  private clearDetail() {
    this.stopActionShake()
    this.clearBlink()
    this.actionText = undefined
    this.detail.removeAll(true)
    this.coin = undefined
    this.cardCoin = undefined
    this.hasHero = false
    this.heroAtX = heroX
    this.card = undefined
    this.targets.delete('info')
    this.targets.delete('act')
    this.targets.delete('minus')
    this.targets.delete('value')
    this.targets.delete('plus')
  }

  hide() {
    this.detailKey = ''
    this.openCardOf = undefined
    this.clearDetail()
    this.body.setVisible(false)
  }

  /** Reuse the bubble refusal shake on a locked action plank, respecting reduced motion. */
  shakeAction(): void {
    const plank = this.targets.get('act')
    if (!plank || prefersReducedMotion()) return
    this.stopActionShake()
    this.actionShake = shakeFeel(this.scene, [plank], BUBBLE_EMPTY.shake, () => {
      this.actionShake = undefined
    })
  }

  private stopActionShake(): void {
    if (!this.actionShake) return
    this.actionShake.stop()
    this.actionShake = undefined
    this.targets.get('act')?.setX(this.actionHomeX)
  }

  /** Blink the disabled plank’s shortfall, not the legacy receipt hidden behind the shop. */
  blinkShortfall(colour: number, count: number, phaseMs: number): void {
    this.clearBlink()
    const text = this.actionText
    if (!text) return
    let lit = true
    text.setTintMode(Phaser.TintModes.FILL).setTint(colour)
    this.blink = this.scene.time.addEvent({
      delay: phaseMs,
      repeat: count * 2 - 2,
      callback: () => {
        lit = !lit
        if (!lit) text.setTintMode(Phaser.TintModes.MULTIPLY).clearTint()
        else text.setTintMode(Phaser.TintModes.FILL).setTint(colour)
      },
    })
  }

  private clearBlink(): void {
    if (!this.blink) return
    this.blink.remove()
    this.blink = undefined
    this.actionText?.setTintMode(Phaser.TintModes.MULTIPLY).clearTint()
  }

  private absolute(point: BagPoint): BagPoint {
    return { x: this.body.x + point.x, y: this.body.y + point.y }
  }
  centre(target: ShopTarget) {
    const part = this.targets.get(target)
    return this.body.visible && part ? this.absolute(part) : null
  }
  heroCentre() {
    return this.body.visible && this.hasHero ? this.absolute({ x: this.heroAtX, y: infoY }) : null
  }
  coinCentre() {
    const coin = this.card?.isOpen() && this.cardCoin ? this.cardCoin : this.coin
    return this.body.visible && coin ? this.absolute(coin) : null
  }
  hit(x: number, y: number) {
    for (const [key, part] of this.targets) {
      if (Math.abs(x - part.x) <= part.width / 2 && Math.abs(y - part.y) <= part.height / 2) return key
    }
    return undefined
  }
  press(key: ShopTarget) {
    const target = this.targets.get(key)
    if (target) pressFeel(this.scene, [target])
  }

  private target(key: ShopTarget, x: number, y: number, w: number, h: number) {
    const part = this.scene.add.container(x, y).setSize(w, h)
    this.targets.set(key, part)
    const holder = key === 'quick' || key === 'prev' || key === 'next' ? this.header : this.detail
    holder.add(part)
    return part
  }

  private label(value: string, x: number, y: number, max: number, font: string = LABEL_FONT_KEY) {
    const word = this.scene.add.bitmapText(0, 0, font, value)
    if (word.width > max) word.setLetterSpacing(-1)
    centreInkOn(word, x, y)
    if (word.width > max) word.setScale(max / word.width, 1)
    return word
  }

  private plank(key: 'act' | 'quick', label: string, x: number, y: number, width: number, icon?: string) {
    const part = this.target(key, x, y, width, buttonH)
    const edge = 8
    part.add(this.scene.add.nineslice(0, 0, FRIENDS_SCENE.askButton, undefined, width, buttonH, edge, edge, edge, edge))
    const room = width - 14 - (icon ? 30 : 0)
    const title = this.label(label, icon ? 15 : 0, 0, room, HUD_FONT_KEY)
    if (icon) part.add(addIcon(this.scene, -Math.round(title.displayWidth / 2) - 1, 0, icon).setDisplaySize(26, 26))
    if (key === 'act') {
      this.actionText = title
      this.actionHomeX = x
    }
    part.add(title)
    return part
  }

  setHeader(view: BagView, heading: string, page: number, pages: number) {
    const key = JSON.stringify([view.quick?.label, heading, page, pages])
    if (key === this.headerKey) return
    this.headerKey = key
    this.header.removeAll(true)
    this.targets.delete('prev')
    this.targets.delete('next')
    this.targets.delete('quick')
    if (view.quick) {
      this.plank('quick', view.quick.label, middle, 23, 214, 'guardar')
      return
    }
    if (heading) this.header.add(this.label(heading, middle, 21, pages > 1 ? 192 : 284))
    if (pages <= 1) return
    this.target('prev', 24, 22, 48, 46).add(addIcon(this.scene, 0, 0, 'seta-esquerda'))
    this.target('next', 268, 22, 48, 46).add(addIcon(this.scene, 0, 0, 'seta-direita'))
    for (let i = 0; i < pages; i++) {
      this.header.add(
        this.scene.add.circle(middle + Math.round((i - (pages - 1) / 2) * 11), 43, 3, i === page ? 0x773722 : 0xcd9b79),
      )
    }
  }

  setReceipt({ view, entry, action, name, qty, deal }: ShopReceipt) {
    const { crop, quoted, lines } = receiptOf(view, entry, qty, deal)
    const key = JSON.stringify([entry?.itemId, action, name, qty, lines, crop?.id])
    if (key === this.detailKey) return
    this.detailKey = key
    this.clearDetail()
    if (entry?.itemId !== this.openCardOf) this.openCardOf = undefined
    this.detailItem = entry?.itemId
    this.hasHero = !!entry
    this.detail.add(this.scene.add.rectangle(middle, 244, 288, 1, 0xbc8d69))
    this.detail.add(this.label(name, middle, 268, quoted ? QUOTE_CARD.nameMax : 284))
    if (!entry) return
    const hero = (
      entry.artwork
        ? this.scene.add.image(heroX, infoY, entry.artwork.texture, entry.artwork.frame)
        : addIcon(this.scene, heroX, infoY, entry.itemId)
    ).setScale(2 * (entry.artwork?.scale ?? 1))
    if (entry.mystery) hero.setTintMode(Phaser.TintModes.FILL).setTint(MYSTERY_COLOUR)
    if (crop) {
      const info = this.target('info', 266, quoted ? QUOTE_CARD.infoY : 322, 46, 46)
      if (!quoted) this.heroAtX = SEED_HERO_X
      const quote = quoted ? this.seedQuote(lines) : undefined
      const startOpen = this.openCardOf === entry.itemId
      this.card = seedCard(this.scene, this.detail, hero, info, crop, this.label.bind(this), quote, startOpen)
    } else {
      this.detail.add(hero)
      lines.forEach((line, i) => {
        const placed = this.line(
          line,
          infoY + Math.round((i - (lines.length - 1) / 2) * lineGap),
          i === 0 && lines.length === 3,
        )
        this.detail.add(placed.row)
        if (placed.coin) this.coin = placed.coin
      })
    }
    if (!action) return
    const stepper = !action.disabled && action.max !== undefined && action.max >= 1
    if (stepper) {
      for (const part of ['minus', 'value', 'plus'] as const) {
        const value = part === 'minus' ? '-' : part === 'plus' ? '+' : String(qty)
        const off = part === 'minus' ? qty <= 1 : part === 'plus' ? qty >= action.max! : false
        const target = this.target(part, stepX[part], buttonY, stepW, buttonH)
        target.add(
          this.scene.add
            .rectangle(0, 0, stepW, buttonH - 2, part === 'value' ? 0xffe1ad : 0xf2c994)
            .setStrokeStyle(2, 0xa06839),
        )
        target.add(this.label(value, 0, 0, stepW - 4).setAlpha(off ? 0.34 : 1))
      }
    }
    const plank = this.plank(
      'act',
      action.label,
      stepper ? 217 : middle,
      buttonY,
      stepper ? 146 : 288,
      action.locked ? 'cadeado' : undefined,
    )
    plank.setAlpha(action.disabled ? 0.62 : 1)
  }

  /** The price rows as any shop shows them, and the same quote as one centred line under the open card. */
  private seedQuote(lines: readonly BagLine[]): SeedQuote {
    const front = lines.map((line, i) => {
      const placed = this.line(line, infoY + Math.round((i - (lines.length - 1) / 2) * lineGap), false)
      if (placed.coin) this.coin = placed.coin
      return placed.row
    })
    const joined = lines.flatMap((line, i) => (i === 0 ? line : ['·', ...line]))
    const strip = this.line(joined, QUOTE_CARD.quoteY, false, 0, 288)
    strip.row.x = middle - Math.round(strip.width / 2)
    if (strip.coin) this.cardCoin = { x: strip.coin.x + strip.row.x, y: strip.coin.y }
    return { front, back: [strip.row] }
  }

  /** One row of words and icons from its left edge; the coin's place is relative to the receipt (or to `x` = 0). */
  private line(tokens: BagLine, y: number, compact: boolean, x = 100, max = 188) {
    const gap = 4,
      iconSize = 24
    let coin: BagPoint | undefined
    const row = this.scene.add.container(x, y)
    const iconCount = tokens.filter((t) => typeof t !== 'string' && 'icon' in t).length
    const room = max - iconCount * iconSize - (tokens.length - 1) * gap
    const words = tokens.map((token) => {
      if (typeof token !== 'string' && 'icon' in token) return undefined
      const value = typeof token === 'string' ? token : token.text
      const text = this.label(value, 0, 0, room, compact && tokens.length === 1 ? NAME_FONT_KEY : LABEL_FONT_KEY)
      if (typeof token !== 'string' && token.warn) text.setTintMode(Phaser.TintModes.FILL).setTint(0x9d301e)
      return text
    })
    const width = words.reduce((w, o) => w + (o?.displayWidth ?? 0), 0)
    const scale = Math.min(1, room / Math.max(1, width))
    let cursor = 0
    tokens.forEach((token, i) => {
      const word = words[i]
      if (word) {
        word.setScale(word.scaleX * scale, 1)
        word.x += cursor + Math.round(word.displayWidth / 2)
        row.add(word)
        cursor += Math.round(word.displayWidth) + gap
      } else if (typeof token !== 'string' && 'icon' in token) {
        const pos = cursor + iconSize / 2
        row.add(addIcon(this.scene, pos, 0, token.icon).setDisplaySize(iconSize, iconSize))
        if (token.icon === COIN_ICON) coin = { x: x + pos, y }
        cursor += iconSize + gap
      }
    })
    return { row, coin, width: cursor - gap }
  }
}
