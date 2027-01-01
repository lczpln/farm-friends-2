import { vec2, type Vec2 } from '@ff2/shared'
import type Phaser from 'phaser'
import { buttonsAt, type ScreenBox } from './buttonsAt'
import { MOVE } from '../constants/edit'
import { ICONS_KEY } from '../constants/entry'
import { HUD_SCENE } from '../constants/entryArt'
import { HUD_ICON } from '../constants/hud'
import { UI_DEPTH } from '../constants/ui'
import { iconFrame } from '../ui/icons'

export type MoveButton = 'ok' | 'cancel'

function button(scene: Phaser.Scene, texture: string, icon: string) {
  const disc = scene.add.image(0, 0, texture)
  const glyph = scene.add.image(0, 0, ICONS_KEY, iconFrame(scene, icon))
  return scene.add
    .container(0, 0, [disc, glyph])
    .setSize(disc.width, disc.height)
    .setDepth(UI_DEPTH + 1)
    .setScrollFactor(0)
}

/** The check and the X that follow what is in hand on the screen. */
export class MoveButtons {
  private readonly ok: Phaser.GameObjects.Container
  private readonly cancel: Phaser.GameObjects.Container
  /** How far down they stand out of the way of the place it came from. */
  private aside = 0

  constructor(private readonly scene: Phaser.Scene) {
    this.ok = button(scene, HUD_SCENE.doneButton, HUD_ICON.done)
    this.cancel = button(scene, HUD_SCENE.closeButton, 'fechar')
  }

  /** Where they are on the screen. */
  get points(): Record<MoveButton, Vec2> {
    return { ok: vec2(this.ok.x, this.ok.y), cancel: vec2(this.cancel.x, this.cancel.y) }
  }

  /** Puts them under a point of the screen, sliding clear of the place the piece came from. */
  follow(under: Vec2, from: ScreenBox | undefined, deltaMs: number): void {
    const { width, height } = this.scene.cameras.main
    const radius = this.ok.width / 2
    const { middle, row, aside } = buttonsAt(under, from, { width, height }, radius)
    const most = MOVE.asidePxPerMs * deltaMs
    this.aside += Math.max(-most, Math.min(most, aside - this.aside))
    const y = Math.round(row + this.aside)
    this.ok.setPosition(Math.round(middle + radius + MOVE.gapPx / 2), y)
    this.cancel.setPosition(Math.round(middle - radius - MOVE.gapPx / 2), y)
  }

  /** The button at a point of the screen. */
  hit(x: number, y: number): MoveButton | null {
    const { ok, cancel } = this.points
    const isOn = (at: Vec2) => Math.hypot(x - at.x, y - at.y) <= this.ok.width / 2
    if (isOn(ok)) return 'ok'
    return isOn(cancel) ? 'cancel' : null
  }

  /** The button a tap began and ended on. */
  pressed({ x, y, downX, downY }: Phaser.Input.Pointer): MoveButton | null {
    const button = this.hit(x, y)
    return button === this.hit(downX, downY) ? button : null
  }

  /** The check is faded while the piece may not stand where it is. */
  allow(isFree: boolean): void {
    this.ok.setAlpha(isFree ? 1 : MOVE.blockedAlpha)
  }

  setShown(areShown: boolean): void {
    this.ok.setVisible(areShown)
    this.cancel.setVisible(areShown)
  }

  destroy(): void {
    this.ok.destroy()
    this.cancel.destroy()
  }
}
