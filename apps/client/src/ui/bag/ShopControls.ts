import Phaser from 'phaser'
import { PIECES_ATLAS_KEY } from '../../constants/assets'
import { MYSTERY_COLOUR, PLANK_LOOK, SHOP_TEXT } from '../../constants/shop'
import {
  COUNT_FONT_KEY,
  HUD_FONT_KEY,
  NAME_FONT_INFO_KEY,
  NAME_FONT_KEY,
  PLAQUE_FONT_INFO_KEY,
  PLAQUE_FONT_KEY,
} from '../../constants/entry'
import { FRIENDS_SCENE } from '../../constants/entryArt'
import { SEED_RECEIPT } from '../../constants/seedReceipt'
import { BUBBLE_EMPTY } from '../../constants/interaction'
import { BAG_LAYER, COIN_ICON, LABEL_FONT_INFO_KEY, LABEL_FONT_KEY, UI_DEPTH } from '../../constants/ui'
import type { BagAction, BagEntry, BagLine, BagPoint, BagRecipe, BagView, PriceChoice } from '../BagPanel'
import { formatReis } from '../formatReis'
import { COUNT_DISC, COUNT_PIP } from '../../constants/countDisc'
import { addIcon } from '../icons'
import { prefersReducedMotion, pressFeel, shakeFeel } from '../kit/feel'
import { ensurePipTexture } from '../kit/Pip'
import { centreCapitalsOn, centreInkOn } from '../textInk'
import { isTagged, type Deal } from './footerDeal'
import { seedCard } from './seedCard'
import { wholePaper } from './tearPose'
import type { TornPaper } from './TornPaper'
import { perkTag } from './perkTag'
import {
  ingredientFits,
  MATERIAL_COST,
  NAME_WIDTH,
  PLANK_EDGES,
  PLANK_ROOM,
  RECEIPT_ROW,
  receiptFit,
  RECIPE,
  ROOMY,
  STRUCK_TOTAL,
} from './receiptFit'
import { receiptOf } from './shopModel'

/** Within the carpenter's 292 × 428 inner paper. The action stays on its baseline even without quantity. */
const middle = 146
const buttonY = 404
const buttonH = 46
const heroX = 54
/** A figure looking right leans out of its frame's middle, head first: this far left it stands between paper and words. */
const FIGURE_LEAN = 8
const infoY = 323
const lineGap = 27
const WARNING_INK = 0x9d301e
/** A row across the whole receipt. */
const rowWidth = 284
/** An action's label and, under it, what it uses up: both clear of the plank's edges. */
const PLANK_NOTE = { labelY: -8, y: 11 } as const
/** The fonts whose words stand on their capitals; the others are laid by their ink. */
const CAPITALS: Readonly<Record<string, string>> = {
  [LABEL_FONT_KEY]: LABEL_FONT_INFO_KEY,
  [NAME_FONT_KEY]: NAME_FONT_INFO_KEY,
  [PLAQUE_FONT_KEY]: PLAQUE_FONT_INFO_KEY,
}
type Spent = Required<Pick<BagAction, 'cost'>> & Pick<BagAction, 'note'>
/** Where a reputation tag hangs (#646): beside the quantity or a sale's old price, lower under a description (the quantity row ends before it). */
const PERK = { x: 243, y: 298, describedY: 324, spreadY: 321, besideMax: 95, packedGap: 22 } as const
/** Description, quantity and total of a discounted purchase: spread so the tag fits between them. */
const SPREAD_ROWS_Y = [288, 314, 353] as const
/** The line through an old price, corner to corner so it never reads as a minus, under the ink so every digit stays whole. */
const STRIKE = { colour: 0xd63a22, thick: 2, rise: 16, step: 2 } as const
/** Where the rows stand, right of the item; a discounted purchase needs more width, its sum ending before the tag. */
const ROWS = { x: 100, max: 188 } as const
const DISCOUNT_ROWS = { heroX: 48, x: 88, max: 200, besideTag: 108 } as const
/** The small key at the header's right (#409): clear of the sheet's X, its pip ending with the grid's last column. */
const QUICK = { x: 237, y: 21, width: 46, height: 44, iconShift: -1, pop: { from: 0, ms: 220 } } as const
/** Its round key, the thief disc's size and rim, on the lighter paper of the quantity's keys. */
const QUICK_DISC = {
  ...COUNT_DISC,
  key: 'disco-atalho',
  colours: { fill: 0xffe9c4, light: 0xffe9c4, rim: 0x30140f },
} as const
/** A heading beside the key starts with the grid's first column. */
const HEADING_LEFT = 30
/** The quantity's paper keys. */
const KEY = { fill: 0xffe1ad, side: 0xf2c994, rim: 0xa06839, rimWidth: 2 } as const
const stepW = 44
const stepX = { minus: 24, value: 68, plus: 112 }
export type QuantityPart = keyof typeof stepX
/** The price of one, picked by whoever sells it (#765): beside the item, over the quantity. */
const PRICE = {
  x: { priceMinus: 122, priceValue: 173, pricePlus: 224 },
  width: { priceMinus: 44, priceValue: 58, pricePlus: 44 },
  y: 329,
  height: 40,
  coinX: 263,
  titleY: 297,
  bandY: 361,
  textX: 100,
  textWidth: 188,
} as const
export type PricePart = keyof typeof PRICE.x
export type ShopTarget = QuantityPart | PricePart | 'act' | 'info' | 'quick' | 'prev' | 'next'

/** A trade on the action plank: sent and waiting for the server (or for its show), then done. */
export interface PlankState {
  stage: 'waiting' | 'done'
  /** Said instead of the action while it waits. */
  label?: string
}

export interface ShopReceipt {
  view: BagView
  entry?: BagEntry
  action?: BagAction
  name: string
  qty: number
  /** The price picked for one, where the action asks for it. */
  price?: number
  deal?: Deal
  plank?: PlankState
}

/** What a token that is no icon says. */
function wordOf(token: Exclude<BagLine[number], { icon: string }>): string {
  if (typeof token === 'string') return token
  return 'struck' in token ? token.struck : token.text
}

interface LoadedFont {
  data: { chars: Record<number, { xAdvance: number }> }
}

/** The widths a discounted purchase's two rows may take, beside a seed's packet or any other item. */
function roomOf(quoted: boolean): { sum: number; total: number } {
  return quoted
    ? { sum: SEED_RECEIPT.tagged.sumMax, total: SEED_RECEIPT.tagged.totalMax }
    : { sum: DISCOUNT_ROWS.besideTag, total: DISCOUNT_ROWS.max }
}

/** Where a sale's struck old price stands, a row of its own; -1 without one. */
function struckRow(lines: readonly BagLine[]): number {
  return lines.findIndex((line) => line.length === 1 && typeof line[0] !== 'string' && 'struck' in line[0]!)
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
  private card?: TornPaper
  /** How far the seed's paper is torn: a receipt drawn anew goes on from there, any other seed starts whole. */
  private tear = wholePaper()
  private heroAt?: BagPoint
  /** The small key last drawn and its count, to tell when it comes to have something to do. */
  private quickOf: BagView['quick']
  private quickCount = 0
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
  /** Tears the seed's paper off its facts, or closes it; whether they are open now. */
  toggleInfo(): boolean {
    this.card?.toggle()
    return this.tear.open
  }
  /** A new quantity wants its total seen (Lucas 2026-12-26): the receipt drawn next lays the paper back over the facts. */
  closeInfo(): void {
    this.tear.open = false
  }
  private detailItem?: string

  private clearDetail() {
    this.stopActionShake()
    this.clearBlink()
    this.actionText = undefined
    this.detail.removeAll(true)
    this.coin = undefined
    this.heroAt = undefined
    this.card = undefined
    this.targets.delete('info')
    this.targets.delete('act')
    this.targets.delete('minus')
    this.targets.delete('value')
    this.targets.delete('plus')
    this.targets.delete('priceMinus')
    this.targets.delete('priceValue')
    this.targets.delete('pricePlus')
  }

  hide() {
    this.headerKey = ''
    this.quickOf = undefined
    this.detailKey = ''
    this.clearDetail()
    this.tear = wholePaper()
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

  shakeQuick(): void {
    const key = this.targets.get('quick')
    if (key && !prefersReducedMotion()) shakeFeel(this.scene, [key], BUBBLE_EMPTY.shake)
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
    return this.body.visible && this.heroAt ? this.absolute(this.heroAt) : null
  }
  coinCentre() {
    return this.body.visible && this.coin ? this.absolute(this.coin) : null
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
    // Words stand on one baseline: a "q" or a "ç" must not lift its line off the others. A lone sign (the stepper's) has none.
    const info = CAPITALS[font]
    if (info && /[\p{L}\d]/u.test(value)) centreCapitalsOn(word, info, x, y)
    else centreInkOn(word, x, y)
    if (word.width > max) word.setScale(max / word.width, 1)
    return word
  }

  private plank(label: string, x: number, y: number, width: number, icon?: string, spent?: Spent) {
    const part = this.target('act', x, y, width, buttonH)
    const edge = 8
    part.add(this.scene.add.nineslice(0, 0, FRIENDS_SCENE.askButton, undefined, width, buttonH, edge, edge, edge, edge))
    const room = width - PLANK_EDGES - (icon ? 30 : 0)
    const title = spent
      ? this.costLabel(part, label, room, spent)
      : this.label(label, icon ? 15 : 0, 0, room, HUD_FONT_KEY)
    if (icon) part.add(addIcon(this.scene, -Math.round(title.displayWidth / 2) - 1, 0, icon).setDisplaySize(26, 26))
    this.actionText = title
    this.actionHomeX = x
    part.add(title)
    return part
  }

  private costLabel(part: Phaser.GameObjects.Container, label: string, room: number, { cost, note }: Spent) {
    const { icon, dotWidth, countWidth, before, after, gap } = MATERIAL_COST
    const dot = this.label('·', 0, 0, dotWidth, HUD_FONT_KEY)
    const material = addIcon(this.scene, 0, 0, cost.itemId).setDisplaySize(icon, icon)
    const count = this.label(String(cost.qty), 0, 0, countWidth, HUD_FONT_KEY)
    const tail = before + dot.displayWidth + after + icon + gap + count.displayWidth
    const title = this.label(label, 0, note ? PLANK_NOTE.labelY : 0, room - tail, HUD_FONT_KEY)
    const words = note ? this.label(note.toUpperCase(), 0, PLANK_NOTE.y, room - tail, PLAQUE_FONT_KEY) : undefined
    const right = Math.round((Math.max(title.displayWidth, words?.displayWidth ?? 0) + tail) / 2)
    title.x -= Math.round(tail / 2)
    if (words) part.add(words.setX(words.x - Math.round(tail / 2)))
    dot.x += right - tail + before + Math.round(dot.displayWidth / 2)
    material.x = right - count.displayWidth - gap - icon / 2
    count.x += right - Math.round(count.displayWidth / 2)
    part.add([dot, material, count])
    return title
  }

  /**
   * The view's small key (Lucas 2026-12-25): its drawing on a small round disc and a pip with how many stacks it
   * moves, as the thief's on the HUD. It is there only while it has something to do, and springs in when that starts.
   */
  private quickKey(iconId: string, count: number, appears: boolean): void {
    const { x, y, width, height, iconShift, pop } = QUICK
    const key = this.target('quick', x, y, width, height)
    ensurePipTexture(this.scene, QUICK_DISC)
    ensurePipTexture(this.scene, COUNT_PIP)
    const digits = this.scene.add.bitmapText(0, 0, COUNT_FONT_KEY, String(count))
    centreInkOn(digits, COUNT_PIP.offsetX, COUNT_PIP.offsetY)
    key.add([
      this.scene.add.image(0, 0, QUICK_DISC.key),
      addIcon(this.scene, iconShift, iconShift, iconId),
      this.scene.add.image(COUNT_PIP.offsetX, COUNT_PIP.offsetY, COUNT_PIP.key),
      digits,
    ])
    if (!appears || prefersReducedMotion()) return
    this.scene.tweens.add({ targets: key, scale: { from: pop.from, to: 1 }, duration: pop.ms, ease: 'Back.easeOut' })
  }

  setHeader(view: BagView, heading: string, page: number, pages: number) {
    const quickCount = view.quick?.count() ?? 0
    const key = JSON.stringify([view.quick?.iconId, quickCount, heading, page, pages])
    if (key === this.headerKey) return
    this.headerKey = key
    this.header.removeAll(true)
    this.targets.delete('prev')
    this.targets.delete('next')
    this.targets.delete('quick')
    // It springs in only on the sheet it was missing from: opening the sheet or the tab finds it in place.
    const appears = this.quickOf === view.quick && this.quickCount === 0
    this.quickOf = view.quick
    this.quickCount = quickCount
    if (view.quick) {
      if (quickCount > 0) this.quickKey(view.quick.iconId, quickCount, appears)
      const title = this.label(heading, 0, 21, 190)
      title.x += HEADING_LEFT + Math.round(title.displayWidth / 2)
      this.header.add(title)
      return
    }
    if (heading) this.header.add(this.label(heading, middle, 21, pages > 1 ? 192 : rowWidth))
    if (pages <= 1) return
    this.target('prev', 24, 22, 48, 46).add(addIcon(this.scene, 0, 0, 'seta-esquerda'))
    this.target('next', 268, 22, 48, 46).add(addIcon(this.scene, 0, 0, 'seta-direita'))
    for (let i = 0; i < pages; i++) {
      this.header.add(
        this.scene.add.circle(middle + Math.round((i - (pages - 1) / 2) * 11), 43, 3, i === page ? 0x773722 : 0xcd9b79),
      )
    }
  }

  setReceipt({ view, entry, action, name, qty, price, deal, plank: trade }: ShopReceipt) {
    const discounted = deal?.kind === 'price' && deal.total !== undefined && !entry?.mystery
    const rows = discounted ? DISCOUNT_ROWS : { ...ROWS, heroX, besideTag: PERK.besideMax }
    const { crop, recipe, lines } = receiptOf(view, entry, qty, deal, (inQuote) =>
      discounted ? receiptFit(deal, Math.max(qty, action?.max ?? 1), roomOf(inQuote), this.widthOf) : ROOMY,
    )
    const perk = deal?.kind === 'price' && !entry?.mystery ? deal.perk : undefined
    const tagged = !!deal && !entry?.mystery && isTagged(deal)
    const key = JSON.stringify([
      entry?.itemId,
      entry?.artwork?.texture,
      entry?.preview?.texture,
      action,
      name,
      qty,
      price,
      lines,
      crop?.id,
      recipe,
      perk,
      trade,
    ])
    if (key === this.detailKey) return
    this.detailKey = key
    this.clearDetail()
    const picked = entry?.itemId !== this.detailItem
    if (picked) this.tear = wholePaper()
    this.detailItem = entry?.itemId
    this.detail.add(this.scene.add.rectangle(middle, 244, 288, 1, 0xbc8d69))
    this.detail.add(this.label(name, middle, recipe ? RECIPE.nameY : 268, NAME_WIDTH))
    if (!entry) return
    const frame = entry.previewFrame ? this.scene.textures.getFrame(PIECES_ATLAS_KEY, entry.previewFrame) : undefined
    const hero = entry.preview
      ? this.scene.add.image(rows.heroX - FIGURE_LEAN, infoY, entry.preview.texture, entry.preview.frame)
      : frame
        ? this.scene.add
            .image(rows.heroX, infoY, PIECES_ATLAS_KEY, entry.previewFrame)
            .setOrigin(0.5)
            .setScale(68 / Math.max(frame.width, frame.height))
        : (entry.artwork
            ? this.scene.add.image(rows.heroX, infoY, entry.artwork.texture, entry.artwork.frame)
            : addIcon(this.scene, rows.heroX, infoY, entry.itemId)
          ).setScale(2 * (entry.artwork?.scale ?? 1))
    if (entry.mystery) hero.setTintMode(Phaser.TintModes.FILL).setTint(MYSTERY_COLOUR)
    this.heroAt = { x: rows.heroX, y: infoY }
    if (recipe) {
      this.heroAt = { x: RECIPE.heroX, y: RECIPE.centreY }
      this.detail.add(hero.setPosition(this.heroAt.x, this.heroAt.y))
      this.recipeInfo(recipe)
    } else if (crop) {
      const { heroX: seedX, info, tagged: beside } = SEED_RECEIPT
      const button = this.target('info', info.x, tagged ? beside.infoY : info.y, 46, 46)
      this.heroAt.x = seedX
      const seed = { hero, button, crop, rows: this.seedRows(lines, tagged), picked }
      const tag = perk && perkTag(this.scene, beside.tag.x, beside.tag.y, perk)
      this.card = seedCard(this.scene, this.detail, this.label.bind(this), this.tear, { ...seed, tag })
    } else if (action?.price && price !== undefined) {
      this.detail.add(hero)
      this.pricePicker(action.price, price)
    } else {
      this.detail.add(hero)
      const gap = lines.length > 3 ? PERK.packedGap : lineGap
      const struck = struckRow(lines)
      const described = struck < 0 ? lines.length === 3 : struck > 0
      // The quantity row, just over the total, ends before the tag.
      const quantityAt = tagged ? lines.length - 2 : -1
      const spread = tagged && described && struck < 0
      lines.forEach((line, i) => {
        const y = spread ? SPREAD_ROWS_Y[i]! : infoY + Math.round((i - (lines.length - 1) / 2) * gap)
        const placed = this.line(line, y, i === 0 && described, rows.x, i === quantityAt ? rows.besideTag : rows.max)
        this.detail.add(placed.row)
        if (placed.coin) this.coin = placed.coin
      })
      const tagY = described ? (spread ? PERK.spreadY : PERK.describedY) : PERK.y
      if (perk) this.detail.add(perkTag(this.scene, PERK.x, tagY, perk))
    }
    if (!action) return
    const stepper = !action.disabled && action.max !== undefined && action.max >= 1
    if (stepper) {
      for (const part of ['minus', 'value', 'plus'] as const) {
        const value = part === 'minus' ? '-' : part === 'plus' ? '+' : String(qty)
        const off = part === 'minus' ? qty <= 1 : part === 'plus' ? qty >= action.max! : false
        const key = this.target(part, stepX[part], buttonY, stepW, buttonH)
        this.paperKey(key, value, stepW, buttonH - 2, part === 'value' ? KEY.fill : KEY.side, off)
      }
    }
    const [x, width] = stepper ? [217, 146] : [middle, PLANK_ROOM + PLANK_EDGES]
    // What can no longer be bought says why at once, instead of a check on a plank that will not come back.
    if (trade && (trade.stage === 'waiting' || !action.disabled)) return this.heldPlank(trade, action.label, x, width)
    const { cost, note } = action
    const spent = cost && { cost, note }
    const plank = this.plank(action.label, x, buttonY, width, action.locked ? 'cadeado' : action.icon, spent)
    plank.setAlpha(action.disabled ? 0.62 : 1)
  }

  private recipeInfo({ summary, ingredients }: BagRecipe) {
    const { summaryY, centreY, gap, left, right, countWidth, countGap } = RECIPE
    const { row, width } = this.line(summary, summaryY, false, 0, rowWidth)
    this.detail.add(row.setX(middle - Math.round(width / 2)))
    const rows = ingredients.map(({ itemId, name, have, need }, i) => {
      const y = centreY + Math.round((i - (ingredients.length - 1) / 2) * gap)
      const count = this.label(have + '/' + need, 0, y, countWidth)
      count.x += right - Math.round(count.displayWidth / 2)
      if (have < need) count.setTintMode(Phaser.TintModes.FILL).setTint(WARNING_INK)
      return { itemId, name, y, count, width: right - left - count.displayWidth - countGap }
    })
    // One name too long for its row (Feijão-de-corda) puts all of them in the small capitals: letters are never squeezed.
    const small = rows.some(({ name, width }) => !ingredientFits(this.widthOf(name), name, width))
    for (const { itemId, name, y, count, width } of rows)
      this.detail.add([this.line([{ icon: itemId }, { text: name, small }], y, false, left, width).row, count])
  }

  private paperKey(
    key: Phaser.GameObjects.Container,
    value: string,
    width: number,
    height: number,
    fill: number,
    off: boolean,
  ) {
    key.add(this.scene.add.rectangle(0, 0, width, height, fill).setStrokeStyle(KEY.rimWidth, KEY.rim))
    key.add(this.label(value, 0, 0, width - 4).setAlpha(off ? 0.34 : 1))
  }

  /** "Preço de cada", its keys and the band it may move in. */
  private pricePicker({ min, max }: PriceChoice, price: number): void {
    const { x, width, y, height, coinX, titleY, bandY, textX, textWidth } = PRICE
    const small = (words: string): BagLine => [{ text: words, small: true }]
    this.detail.add(this.line(small(SHOP_TEXT.priceOfOne), titleY, false, textX, textWidth).row)
    for (const part of ['priceMinus', 'priceValue', 'pricePlus'] as const) {
      const value = part === 'priceMinus' ? '-' : part === 'pricePlus' ? '+' : formatReis(price)
      const off = part === 'priceMinus' ? price <= min : part === 'pricePlus' ? price >= max : false
      const key = this.target(part, x[part], y, width[part], height)
      this.paperKey(key, value, width[part], height, part === 'priceValue' ? KEY.fill : KEY.side, off)
    }
    this.detail.add(addIcon(this.scene, coinX, y, COIN_ICON).setDisplaySize(24, 24))
    const band = small(SHOP_TEXT.priceBand(formatReis(min), formatReis(max)))
    this.detail.add(this.line(band, bandY, false, textX, textWidth).row)
  }

  /** The plank held down after a press: its words while the server has not answered, then a check. */
  private heldPlank({ stage, label }: PlankState, action: string, x: number, width: number): void {
    const done = stage === 'done'
    const { tint, scale, sink, check, checkFrom, checkMs } = PLANK_LOOK
    const plank = this.plank(done ? '' : (label ?? action), x, buttonY, width, done ? check : undefined)
    const [wood, mark] = plank.list as (Phaser.GameObjects.NineSlice | Phaser.GameObjects.Image)[]
    wood!.setTint(tint)
    plank.setScale(scale)
    for (const part of plank.list as Phaser.GameObjects.Image[]) part.y += sink
    if (!done || prefersReducedMotion()) return
    const size = mark!.scale
    this.scene.tweens.add({
      targets: mark!.setScale(size * checkFrom),
      scale: size,
      duration: checkMs,
      ease: 'Back.easeOut',
    })
  }

  /** A seed's two rows under its kind, narrowed for its "i" or, with a price tag, the quantity for the tag; the open card covers them until it closes. */
  private seedRows(lines: readonly BagLine[], tagged: boolean) {
    const { left, rows, tagged: beside } = SEED_RECEIPT
    return lines.map((line, i) => {
      const y = (tagged ? beside.y : rows.y)[i]!
      const max = !tagged ? rows.max : i === lines.length - 1 ? beside.totalMax : beside.sumMax
      const placed = this.line(line, y, false, left, max)
      if (placed.coin) this.coin = placed.coin
      return placed.row
    })
  }

  /** A stepped pixel line from the bottom left to the top right corner of a word `width` wide, centred on its row. */
  private strike(left: number, width: number) {
    const { colour, thick, rise, step } = STRIKE
    const line = this.scene.add.graphics().fillStyle(colour)
    const steps = rise / step
    for (let i = 0; i < steps; i++) {
      const from = Math.round((width * i) / steps)
      const to = Math.round((width * (i + 1)) / steps)
      line.fillRect(left + from, rise / 2 - (i + 1) * step, to - from, thick)
    }
    return line
  }

  /** A row's natural width in the label face, or the small one, before anything is squeezed. */
  private readonly widthOf = (text: string, small = false): number => {
    const { chars } = (this.scene.cache.bitmapFont.get(small ? NAME_FONT_KEY : LABEL_FONT_KEY) as LoadedFont).data
    return [...text].reduce((sum, letter) => sum + (chars[letter.codePointAt(0)!]?.xAdvance ?? 0), 0)
  }

  /** One row of words and icons from its left edge, and how wide it is; the coin's place is relative to the receipt. */
  private line(tokens: BagLine, y: number, compact: boolean, x: number = ROWS.x, max: number = ROWS.max) {
    const { gap, icon: iconSize } = RECEIPT_ROW
    let coin: BagPoint | undefined
    const row = this.scene.add.container(x, y)
    const iconCount = tokens.filter((t) => typeof t !== 'string' && 'icon' in t).length
    const inTotal = tokens.length > 1 && tokens.some((t) => typeof t !== 'string' && 'struck' in t)
    const room = max - iconCount * iconSize - (tokens.length - 1) * gap - (inTotal ? 2 * STRUCK_TOTAL.gap : 0)
    const words = tokens.map((token) => {
      if (typeof token !== 'string' && 'icon' in token) return undefined
      const value = wordOf(token)
      const small =
        (compact && tokens.length === 1) ||
        (typeof token !== 'string' && ('struck' in token || ('small' in token && token.small)))
      // The small face only has capitals.
      const text = small
        ? this.label(value.toUpperCase(), 0, 0, room, NAME_FONT_KEY)
        : this.label(value, 0, 0, room, LABEL_FONT_KEY)
      if (typeof token !== 'string' && 'warn' in token && token.warn)
        text.setTintMode(Phaser.TintModes.FILL).setTint(WARNING_INK)
      return text
    })
    const width = words.reduce((w, o) => w + (o?.displayWidth ?? 0), 0)
    const scale = Math.min(1, room / Math.max(1, width))
    let cursor = 0
    tokens.forEach((token, i) => {
      const word = words[i]
      if (word) {
        word.setScale(word.scaleX * scale, 1)
        const struck = typeof token !== 'string' && 'struck' in token
        const over = struck && inTotal ? STRUCK_TOTAL.over : 0
        if (struck && inTotal) cursor += STRUCK_TOTAL.gap
        word.x += cursor + Math.round(word.displayWidth / 2)
        if (struck) row.add(this.strike(cursor - over, word.displayWidth + over * 2))
        row.add(word)
        cursor += Math.round(word.displayWidth) + gap
        if (struck && inTotal) cursor += STRUCK_TOTAL.gap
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
