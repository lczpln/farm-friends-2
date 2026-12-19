import { baitOf, cropOfSeed, rodOf, spotOf, type LevelUnlock } from '@ff2/shared'
import type Phaser from 'phaser'
import { EFFECT } from '../../constants/effects'
import { ICONS_KEY } from '../../constants/entry'
import { NOTICE_SCENE } from '../../constants/entryArt'
import { LEVEL_UP } from '../../constants/levelUp'
import { FEEL, LABEL_FONT_KEY, UI_DEPTH } from '../../constants/ui'
import { addStripAnimation } from '../../entities/asepriteSheet'
import { iconFrame } from '../icons'
import { CutPaper } from '../kit/CutPaper'

/**
 * Where an unlock goes when the show ends: into the Bolsa (a seed), the energy bar (more room in it) or the garden
 * gate's sign (a bigger garden, #140). A place stays where it opened.
 */
export type UnlockHome = 'bag' | 'energy' | 'garden' | 'place'

/** What one unlock shows: its icon, its short name, and where it goes. */
export function unlockLook(unlock: LevelUnlock): { iconId: string; name: string; home: UnlockHome } {
  if (unlock.kind === 'energy') {
    return { iconId: LEVEL_UP.energyIcon, name: LEVEL_UP.energyLabel(unlock.amount), home: 'energy' }
  }
  if (unlock.kind === 'plot') return { iconId: LEVEL_UP.plotIcon, name: LEVEL_UP.plotLabel, home: 'garden' }
  if (unlock.kind === 'rod') {
    return { iconId: `ferramenta-vara-${unlock.rodId}`, name: rodOf(unlock.rodId).name, home: 'bag' }
  }
  if (unlock.kind === 'bait') {
    const id = unlock.baitId
    return { iconId: id.startsWith('isca-') ? id : `isca-${id}`, name: baitOf(id).name, home: 'bag' }
  }
  if (unlock.kind === 'decoration') {
    return { iconId: unlock.pieceIds.at(-1)!, name: LEVEL_UP.decorationLabel, home: 'place' }
  }
  if (unlock.kind === 'spot') {
    // A familiar catch until the float icon lands (#406).
    const iconId = unlock.spotId === 'corredeira' ? 'peixe-cascudo' : 'peixe-tilapia'
    return { iconId, name: spotOf(unlock.spotId).name, home: 'place' }
  }
  return { iconId: unlock.seedId, name: cropOfSeed(unlock.seedId)?.name ?? unlock.seedId, home: 'bag' }
}

/**
 * One thing a new Nível opened, as the level-up shows it: its icon at twice its size with its name in ink on a small
 * parchment tag under it (the toasts' paper, cut to size). Placed by the icon's middle; the name keeps its glyphs on
 * whole pixels.
 */
export class UnlockBadge {
  readonly container: Phaser.GameObjects.Container
  private readonly icon: Phaser.GameObjects.Image
  private readonly name: Phaser.GameObjects.BitmapText
  private placeEffect?: Phaser.GameObjects.Sprite
  private sawdust = false
  private readonly tag: CutPaper
  home: UnlockHome = 'bag'

  constructor(private readonly scene: Phaser.Scene) {
    this.icon = scene.add.image(0, 0, ICONS_KEY).setScale(LEVEL_UP.unlockIconScale)
    this.name = scene.add.bitmapText(0, 0, LABEL_FONT_KEY, '')
    this.tag = new CutPaper(scene, NOTICE_SCENE.strip, FEEL.toastCorner, 0)
    this.container = scene.add
      .container(0, 0, [...this.tag.parts, this.icon, this.name])
      .setScrollFactor(0)
      .setDepth(UI_DEPTH + LEVEL_UP.layer.unlock)
      .setVisible(false)
  }

  show(unlock: LevelUnlock): void {
    const look = unlockLook(unlock)
    this.home = look.home
    this.sawdust = unlock.kind === 'decoration'
    this.icon.setFrame(iconFrame(this.scene, look.iconId))
    this.name.setText(look.name)
    const { tagPaddingX: padX, tagPaddingY: padY } = LEVEL_UP
    const width = this.name.width + padX * 2
    const height = this.name.height + padY * 2
    const left = -Math.round(width / 2)
    const top = Math.round(this.icon.displayHeight / 2) + LEVEL_UP.labelGap
    this.tag.place(left, top, width, height).setAlpha(1)
    this.name.setPosition(left + padX, top + padY).setAlpha(1)
    this.container.setScale(1).setAlpha(1).setVisible(true)
  }

  /** Across the badge as shown: the wider of the icon and its name's tag (the row lays badges out by it). */
  get width(): number {
    return Math.max(this.icon.displayWidth, this.name.width + LEVEL_UP.tagPaddingX * 2)
  }

  /** From the icon centre down to the bottom of the parchment. */
  get belowCentre(): number {
    return this.name.y + this.name.height + LEVEL_UP.tagPaddingY
  }

  /** The name and its tag go first when the badge flies home: only the icon lands. */
  dropName(ms: number): void {
    this.scene.tweens.add({ targets: [this.name, ...this.tag.parts], alpha: 0, duration: ms })
  }

  fadeInPlace(): void {
    const { key, origin } = this.sawdust ? EFFECT.chips : EFFECT.fishRing
    if (addStripAnimation(this.scene, key)) {
      if (!this.placeEffect) {
        this.placeEffect = this.scene.add.sprite(0, LEVEL_UP.rippleY, key)
        this.container.addAt(this.placeEffect, 0)
      }
      this.placeEffect
        .setVisible(true)
        .setY(this.sawdust ? 0 : LEVEL_UP.rippleY)
        .setOrigin(...origin)
        .setScale(this.sawdust ? LEVEL_UP.sawdustScale : LEVEL_UP.rippleScale)
        .play({ key, timeScale: this.sawdust ? 1 : LEVEL_UP.rippleSpeed, repeat: 0 })
    }
    this.scene.tweens.add({
      targets: this.container,
      delay: LEVEL_UP.placeHoldMs,
      duration: LEVEL_UP.placeFadeMs,
      alpha: 0,
      onComplete: () => this.hide(),
    })
  }

  hide(): void {
    this.placeEffect?.stop().setVisible(false)
    this.scene.tweens.killTweensOf([this.container, this.name, ...this.tag.parts])
    this.container.setVisible(false)
  }
}
