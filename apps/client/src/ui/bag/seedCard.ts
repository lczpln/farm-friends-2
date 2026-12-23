import Phaser from 'phaser'
import { formatDuration, type CropSheet, type WaterNeed } from '@ff2/shared'
import { HUD_SCENE, NOTICE_SCENE } from '../../constants/entryArt'
import { HUD_FONT_KEY } from '../../constants/entry'
import { DURATION_ICON } from '../duration'
import { addIcon } from '../icons'

const WATER: Record<WaterNeed, string> = { low: 'Baixa', medium: 'Média', high: 'Alta' }
const NOTE = 'Frio ou seca podem atrasar.'
const INK = { value: 0x48220e, caption: 0x704123, rule: 0xb67d4d, paper: 0xf8e3c7, shade: 0x67391e } as const
export const SEED_HERO_X = 37
/** The full card's pivot, in the middle of the receipt so it turns in place. */
const CARD_Y = 327
/**
 * A shop keeps its whole receipt in view (#648): the card opens over the grid instead, one fact per row, and the "i"
 * rides the name's row.
 */
export const QUOTE_CARD = { y: 150, height: 176, rowGap: 34, infoY: 271, nameMax: 196 } as const
type Label = (text: string, x: number, y: number, max: number, font?: string) => Phaser.GameObjects.BitmapText

/** A shop's receipt: its price rows beside the seed (front), and where the card opens, over the grid. */
export interface SeedQuote {
  front: Phaser.GameObjects.GameObject[]
  holder: Phaser.GameObjects.Container
}

export interface SeedCardControl {
  toggle(): void
  isOpen(): boolean
}

/**
 * Without a quote (the Bolsa) both faces share the receipt area and the front shows the base time. With one (a shop)
 * the receipt keeps its price and the card opens over the grid, one fact per row. Neither intercepts touches.
 */
export function seedCard(
  scene: Phaser.Scene,
  detail: Phaser.GameObjects.Container,
  hero: Phaser.GameObjects.Image,
  button: Phaser.GameObjects.Container,
  crop: CropSheet,
  label: Label,
  quote?: SeedQuote,
  startOpen = false,
): SeedCardControl {
  const add = scene.add
  const base = add.container()
  base.add(
    quote
      ? [hero, ...quote.front]
      : [
          hero.setX(SEED_HERO_X),
          addIcon(scene, 88, 308, DURATION_ICON).setDisplaySize(29, 29),
          label('Tempo base', 166, 308, 119),
          label(formatDuration(crop.growMs), 151, 338, 138),
        ],
  )
  const info = add.container()
  info.add([
    add.image(0, 0, HUD_SCENE.closeButton).setDisplaySize(40, 40),
    label('i', 0, 0, 25, HUD_FONT_KEY).setScale(1.18),
  ])
  const close = add.container().setVisible(false)
  close.add([
    add.image(0, 0, HUD_SCENE.closeButton).setDisplaySize(33, 33),
    addIcon(scene, 0, 0, 'fechar').setDisplaySize(31, 31),
  ])
  button.add([info, close])

  const card = add.container(0, quote ? QUOTE_CARD.y : CARD_Y).setVisible(false)
  if (quote) {
    detail.addAt(base, detail.list.indexOf(button))
    quote.holder.add(card)
  } else detail.addAt([base, card], detail.list.indexOf(button))
  const height = quote ? QUOTE_CARD.height : 92
  const paper = () => add.nineslice(146, 0, NOTICE_SCENE.paper, undefined, 288, height, 10, 10, 10, 10)
  const ink = (word: Phaser.GameObjects.BitmapText, colour: number) =>
    word.setTintMode(Phaser.TintModes.FILL).setTint(colour)
  const value = (text: string, x: number, y: number, max: number) => ink(label(text, x, y, max), INK.value)
  const small = (text: string, x: number, y: number, max = 286) =>
    ink(label(text, x, y, max).setScale(0.83), INK.caption)
  const { minC, maxC } = crop.climate
  const temperature = minC + ' a ' + maxC + ' °C'
  card.add([paper().setTint(INK.shade).setAlpha(0.42).setY(2), paper().setTint(INK.paper)])
  if (quote) {
    // One fact per row: icon, caption from the left, value to the right; the note under a rule.
    const rows = [
      { icon: 'termometro', size: 24, caption: 'Temp. ideal', value: temperature },
      { icon: 'gota-cheia', size: 40, caption: 'Água', value: WATER[crop.water] },
      { icon: DURATION_ICON, size: 28, caption: 'Tempo base', value: formatDuration(crop.growMs) },
    ]
    const at = (word: Phaser.GameObjects.BitmapText, edge: number, side: 1 | -1) =>
      word.setX(word.x + edge + (side * word.displayWidth) / 2)
    const first = -QUOTE_CARD.height / 2 + 30
    rows.forEach((row, i) => {
      const y = first + i * QUOTE_CARD.rowGap
      card.add([
        addIcon(scene, 30, y, row.icon).setDisplaySize(row.size, row.size),
        at(small(row.caption, 0, y, 130), 50, 1),
        at(value(row.value, 0, y, 110), 270, -1),
      ])
      if (i < rows.length - 1) card.add(add.rectangle(146, y + QUOTE_CARD.rowGap / 2, 256, 1, INK.rule).setAlpha(0.5))
    })
    const noteY = first + rows.length * QUOTE_CARD.rowGap - 4
    card.add([add.rectangle(146, noteY - 14, 256, 1, INK.rule), small(NOTE, 146, noteY + 4)])
  } else {
    card.add([
      add.rectangle(135, -15, 1, 41, INK.rule),
      add.rectangle(146, 13, 256, 1, INK.rule),
      addIcon(scene, 25, -27, 'termometro').setDisplaySize(21, 21),
      small('Temp. ideal', 80, -27),
      addIcon(scene, 165, -27, 'gota-cheia').setDisplaySize(38, 38),
      small('Água', 198, -27),
      value(temperature, 69, -2, 120),
      value(WATER[crop.water], 190, -2, 95),
      small(NOTE, 146, 29),
    ])
  }
  const stop = () => scene.tweens.killTweensOf([base, card])
  card.once(Phaser.GameObjects.Events.DESTROY, stop)
  let open = false
  const show = (opened: boolean) => {
    open = opened
    info.setVisible(!open)
    close.setVisible(open)
  }
  if (startOpen) {
    // A rebuild of the same seed (a new quantity) keeps the card as the player left it, without turning it again.
    show(true)
    if (!quote) base.setAlpha(0)
    card.setVisible(true)
  }
  return {
    isOpen: () => open,
    toggle: () => {
      stop()
      show(!open)
      if (open) {
        card.setVisible(true).setScale(1, 0.23).setAlpha(0.35)
        if (!quote) scene.tweens.add({ targets: base, alpha: 0, duration: 65 })
        scene.tweens.add({ targets: card, scaleY: 1, alpha: 1, duration: 200, ease: 'Quad.easeOut' })
      } else {
        if (!quote) scene.tweens.add({ targets: base, alpha: 1, duration: 140, delay: 50 })
        scene.tweens.add({
          targets: card,
          scaleY: 0.18,
          alpha: 0,
          duration: 165,
          ease: 'Quad.easeIn',
          onComplete: () => card.setVisible(false),
        })
      }
    },
  }
}
