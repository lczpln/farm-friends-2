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
 * A shop keeps its quote under the card (#648): the card is shorter, its three facts side by side, and the quote's
 * single line sits between it and the quantity stepper. Its "i" rides the name's row, so the open card's X lands on
 * the card's corner instead of over a fact.
 */
export const QUOTE_CARD = { y: 315, height: 70, quoteY: 366, infoY: 271, nameMax: 196 } as const
type Label = (text: string, x: number, y: number, max: number, font?: string) => Phaser.GameObjects.BitmapText

/** What the shop's receipt shows beside the seed (front) and under the open card (back). */
export interface SeedQuote {
  front: Phaser.GameObjects.GameObject[]
  back: Phaser.GameObjects.GameObject[]
}

export interface SeedCardControl {
  toggle(): void
  isOpen(): boolean
}

/**
 * Both faces share the existing receipt area. Neither can intercept touches on the action, the stepper or the grid.
 * Without a quote (the Bolsa) the front shows the base time; with one (a shop) the front keeps the price and the back
 * keeps it too, on one line under a shorter card.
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
  const strip = add.container().setVisible(false)
  if (quote) strip.add(quote.back)
  detail.addAt([base, card, strip], detail.list.indexOf(button))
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
    // Three columns: temperature, water, base time. Captions over values, the note under a rule.
    const columns = [
      { x: 62, icon: 'termometro', iconSize: 19, caption: 'Temp.', value: temperature, max: 116 },
      { x: 160, icon: 'gota-cheia', iconSize: 34, caption: 'Água', value: WATER[crop.water], max: 72 },
      { x: 240, icon: DURATION_ICON, iconSize: 21, caption: 'Tempo', value: formatDuration(crop.growMs), max: 88 },
    ]
    for (const { x, icon, iconSize, caption, value: text, max } of columns) {
      const word = small(caption, x + 12, -22, max - 24)
      card.add([
        addIcon(scene, x + 12 - Math.round(word.displayWidth / 2) - 13, -22, icon).setDisplaySize(iconSize, iconSize),
        word,
        value(text, x, -1, max),
      ])
    }
    card.add([
      add.rectangle(111, -10, 1, 30, INK.rule),
      add.rectangle(200, -10, 1, 30, INK.rule),
      add.rectangle(146, 13, 256, 1, INK.rule),
      small(NOTE, 146, 24),
    ])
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
  const stop = () => scene.tweens.killTweensOf([base, card, strip])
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
    base.setAlpha(0)
    card.setVisible(true)
    strip.setVisible(true)
  }
  return {
    isOpen: () => open,
    toggle: () => {
      stop()
      show(!open)
      if (open) {
        card.setVisible(true).setScale(1, 0.23).setAlpha(0.35)
        strip.setVisible(true).setAlpha(0)
        scene.tweens.add({ targets: base, alpha: 0, duration: 65 })
        scene.tweens.add({ targets: card, scaleY: 1, alpha: 1, duration: 200, ease: 'Quad.easeOut' })
        scene.tweens.add({ targets: strip, alpha: 1, duration: 140, delay: 60 })
      } else {
        scene.tweens.add({ targets: base, alpha: 1, duration: 140, delay: 50 })
        scene.tweens.add({ targets: strip, alpha: 0, duration: 90, onComplete: () => strip.setVisible(false) })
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
