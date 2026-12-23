import Phaser from 'phaser'
import { formatDuration, type CropSheet, type WaterNeed } from '@ff2/shared'
import { HUD_SCENE, NOTICE_SCENE } from '../../constants/entryArt'
import { HUD_FONT_KEY } from '../../constants/entry'
import { DURATION_ICON } from '../duration'
import { addIcon } from '../icons'

const WATER: Record<WaterNeed, string> = { low: 'Baixa', medium: 'Média', high: 'Alta' }
export const SEED_HERO_X = 37
type Label = (text: string, x: number, y: number, max: number, font?: string) => Phaser.GameObjects.BitmapText

export interface SeedCardControl {
  toggle(): void
  isOpen(): boolean
}

/**
 * Both faces share the existing receipt area. Neither can intercept touches on the action, the stepper or the grid.
 * The front shows the base time (the Bolsa) or, in a shop, its price rows (`front`, #648): the open card is the same
 * in both and covers them until it is closed (Lucas 2026-12-23: the player only compares the seed's facts there).
 */
export function seedCard(
  scene: Phaser.Scene,
  detail: Phaser.GameObjects.Container,
  hero: Phaser.GameObjects.Image,
  button: Phaser.GameObjects.Container,
  crop: CropSheet,
  label: Label,
  front?: Phaser.GameObjects.GameObject[],
  startOpen = false,
): SeedCardControl {
  const add = scene.add
  const base = add.container()
  base.add([
    hero.setX(SEED_HERO_X),
    ...(front ?? [
      addIcon(scene, 88, 308, DURATION_ICON).setDisplaySize(29, 29),
      label('Tempo base', 166, 308, 119),
      label(formatDuration(crop.growMs), 151, 338, 138),
    ]),
  ])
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

  // Place the pivot in the middle of the card so it turns in place.
  const card = add.container(0, 327).setVisible(false)
  detail.addAt([base, card], detail.list.indexOf(button))
  const paper = () => add.nineslice(146, 0, NOTICE_SCENE.paper, undefined, 288, 92, 10, 10, 10, 10)
  const value = (text: string, x: number, max: number) =>
    label(text, x, -2, max).setTintMode(Phaser.TintModes.FILL).setTint(0x48220e)
  const small = (text: string, x: number, y: number) =>
    label(text, x, y, 286).setScale(0.83).setTintMode(Phaser.TintModes.FILL).setTint(0x704123)
  const { minC, maxC } = crop.climate
  card.add([
    paper().setTint(0x67391e).setAlpha(0.42).setY(2),
    paper().setTint(0xf8e3c7),
    add.rectangle(135, -15, 1, 41, 0xb67d4d),
    add.rectangle(146, 13, 256, 1, 0xb67d4d),
    addIcon(scene, 25, -27, 'termometro').setDisplaySize(21, 21),
    small('Temp. ideal', 80, -27),
    addIcon(scene, 165, -27, 'gota-cheia').setDisplaySize(38, 38),
    small('Água', 198, -27),
    value(minC + ' a ' + maxC + ' °C', 69, 120),
    value(WATER[crop.water], 190, 95),
    small('Frio ou seca podem atrasar.', 146, 29),
  ])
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
    base.setAlpha(0)
    card.setVisible(true)
  }
  const toggle = () => {
    stop()
    show(!open)
    if (open) {
      card.setVisible(true).setScale(1, 0.23).setAlpha(0.35)
      scene.tweens.add({ targets: base, alpha: 0, duration: 65 })
      scene.tweens.add({ targets: card, scaleY: 1, alpha: 1, duration: 200, ease: 'Quad.easeOut' })
    } else {
      scene.tweens.add({ targets: base, alpha: 1, duration: 140, delay: 50 })
      scene.tweens.add({
        targets: card,
        scaleY: 0.18,
        alpha: 0,
        duration: 165,
        ease: 'Quad.easeIn',
        onComplete: () => card.setVisible(false),
      })
    }
  }
  return { toggle, isOpen: () => open }
}
