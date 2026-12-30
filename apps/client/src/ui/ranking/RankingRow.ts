import type { CharacterLook } from '@ff2/shared'
import Phaser from 'phaser'
import { NAME_FONT_KEY } from '../../constants/entry'
import { FRIEND_PORTRAIT } from '../../constants/friends'
import { RANKING_ROW } from '../../constants/rankingRow'
import { LABEL_FONT_KEY, UI_DEPTH } from '../../constants/ui'
import { fitText } from '../friends/friendLines'
import type { FriendPortraits } from '../friends/FriendPortraits'
import { ensureRingedDisc } from '../headPortrait'
import { addIcon } from '../icons'
import { prefersReducedMotion, pulseFeel } from '../kit/feel'
import { addScreenText } from '../paperSlice'

type RowObject = Phaser.GameObjects.GameObject &
  Phaser.GameObjects.Components.Transform &
  Phaser.GameObjects.Components.AlphaSingle &
  Phaser.GameObjects.Components.Visible

/** A part of a row, placed from the row's top left; `ready` false keeps it hidden (a head still being painted). */
interface RowPart {
  object: RowObject
  dx: number
  dy: number
  ready?: () => boolean
}

/** What a row says. */
export interface RankingLine {
  place: number
  /** An icon in the number's stead (the first place's trophy). */
  badge?: string
  look: CharacterLook
  name: string
  /** A quieter line under the name. */
  detail?: string
  /** What ranks them, at the row's right; left out where the detail says it, so a long name has the whole width. */
  amount?: string
  /** The reader's own row. */
  own: boolean
  /** A wider place for a list with badges, the same on all its rows. */
  placeWidth?: number
}

/** One line of a ranking on a sheet's paper, the same on every ranking: its owner places it from its top left. */
export class RankingRow {
  private readonly parts: RowPart[] = []
  private readonly band?: Phaser.GameObjects.Rectangle
  /** 0 hidden to 1 in place, as it pops in. */
  private shown = 1
  private at = { left: 0, top: 0, alpha: 1, visible: false }

  constructor(
    private readonly scene: Phaser.Scene,
    portraits: FriendPortraits,
    line: RankingLine,
    width: number,
  ) {
    const { height, lineGap, cellGap, ownBand, layer, ink, detailInk } = RANKING_ROW
    const placeWidth = line.placeWidth ?? RANKING_ROW.placeWidth
    const middle = height / 2
    if (line.own) {
      this.band = scene.add
        .rectangle(0, 0, width + ownBand.inset * 2, height, ownBand.colour, ownBand.alpha)
        .setStrokeStyle(ownBand.edge.width, ownBand.edge.colour)
        .setScrollFactor(0)
        .setDepth(UI_DEPTH + layer.band)
      this.add(this.band, width / 2, middle)
    }
    if (line.badge) {
      const badge = addIcon(scene, 0, 0, line.badge)
      this.add(badge.setScrollFactor(0).setDepth(UI_DEPTH + layer.ink), placeWidth / 2, middle)
    } else {
      const place = this.text(String(line.place), ink)
      this.add(place, Math.round(placeWidth / 2 - place.width / 2), Math.round(middle - place.height / 2))
    }
    const disc = FRIEND_PORTRAIT.radius + FRIEND_PORTRAIT.ring
    const headX = placeWidth + cellGap + disc
    this.addHead(portraits, line.look, headX, middle)
    const amount = line.amount === undefined ? undefined : this.text(line.amount, ink)
    const textLeft = headX + disc + cellGap
    const name = this.nameText(line.name, width - (amount ? amount.width + cellGap : 0) - textLeft)
    const detail = line.detail === undefined ? undefined : this.text(line.detail, detailInk, width - textLeft)
    const block = name.height + (detail ? lineGap + detail.height : 0)
    const top = Math.round(middle - block / 2)
    // The amount stands on the name's line, so the detail has the whole width under both (critic).
    this.add(name, textLeft, top)
    if (amount) this.add(amount, width - amount.width, top)
    if (detail) this.add(detail, textLeft, top + name.height + lineGap)
  }

  /** Stands with its top left at (left, top), its parts on whole px. */
  place(left: number, top: number, alpha: number, visible = true): void {
    this.at = { left, top, alpha, visible }
    this.update()
  }

  /** Pops in as the `index`th row; the reader's own swells once after. */
  pop(index: number): void {
    if (prefersReducedMotion()) return
    const { staggerMs, popMs, ownPulseDelayMs } = RANKING_ROW.feel
    this.shown = 0
    this.scene.tweens.add({
      targets: this,
      shown: 1,
      delay: index * staggerMs,
      duration: popMs,
      ease: 'Back.easeOut',
      onUpdate: () => this.update(),
    })
    const { band } = this
    if (!band) return
    this.scene.time.delayedCall(index * staggerMs + ownPulseDelayMs, () => {
      if (band.active && band.visible) pulseFeel(this.scene, [band])
    })
  }

  destroy(): void {
    this.scene.tweens.killTweensOf(this)
    for (const { object } of this.parts) object.destroy()
    this.parts.length = 0
  }

  private update(): void {
    const { left, top, alpha, visible } = this.at
    const lift = Math.round((1 - this.shown) * RANKING_ROW.feel.rise)
    for (const { object, dx, dy, ready } of this.parts)
      object
        .setVisible(visible && (ready?.() ?? true))
        .setPosition(Math.round(left + dx), Math.round(top + dy + lift))
        .setAlpha(alpha * this.shown)
  }

  private add(object: RowObject, dx: number, dy: number, ready?: () => boolean): void {
    this.parts.push({ object, dx, dy, ready })
  }

  private addHead(portraits: FriendPortraits, look: CharacterLook, x: number, y: number): void {
    const { scene } = this
    const { backdropKey, radius, ring, colours } = FRIEND_PORTRAIT
    ensureRingedDisc(scene, backdropKey, radius + ring, ring, { ring: colours.ring, fill: colours.backdrop })
    const disc = () =>
      scene.add
        .image(0, 0, backdropKey)
        .setScrollFactor(0)
        .setDepth(UI_DEPTH + RANKING_ROW.layer.ink)
    this.add(disc(), x, y)
    const head = disc()
    let painted = false
    this.add(head, x, y, () => painted)
    void portraits.portraitOf(look).then((key) => {
      if (!key || !head.active) return
      head.setTexture(key)
      painted = true
      this.update()
    })
  }

  /** A name too long for the label font goes in the small capitals, which keep more of it. */
  private nameText(name: string, room: number): Phaser.GameObjects.BitmapText {
    const text = this.text(name, RANKING_ROW.ink)
    if (text.width <= room) return text
    text.destroy()
    return this.text(name.toLocaleUpperCase('pt-BR'), RANKING_ROW.ink, room, NAME_FONT_KEY)
  }

  /** A text too long for its room loses letters until it fits. */
  private text(
    words: string,
    colour: number,
    room = Infinity,
    font: string = LABEL_FONT_KEY,
  ): Phaser.GameObjects.BitmapText {
    const text = addScreenText(this.scene, font, words)
    return text
      .setText(fitText(words, room, (shorter) => text.setText(shorter).width))
      .setTintMode(Phaser.TintModes.FILL)
      .setTint(colour)
      .setDepth(UI_DEPTH + RANKING_ROW.layer.ink)
  }
}
