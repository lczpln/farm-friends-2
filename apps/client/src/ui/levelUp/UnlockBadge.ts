import { cropOfSeed, type LevelUnlock } from '@ff2/shared'
import type Phaser from 'phaser'
import { ICONS_KEY } from '../../constants/entry'
import { NOTICE_SCENE } from '../../constants/entryArt'
import { LEVEL_UP } from '../../constants/levelUp'
import { FEEL, LABEL_FONT_KEY, UI_DEPTH } from '../../constants/ui'
import { iconFrame } from '../icons'
import { CutPaper } from '../kit/CutPaper'

/**
 * Where an unlock goes when the show ends: into the Bolsa (a seed), the energy bar (more room in it) or the garden
 * gate's sign (a bigger garden, #140).
 */
export type UnlockHome = 'bag' | 'energy' | 'garden'

/** What one unlock shows: its icon, its short name, and where it goes. */
export function unlockLook(unlock: LevelUnlock): { iconId: string; name: string; home: UnlockHome } {
  if (unlock.kind === 'energy') {
    return { iconId: LEVEL_UP.energyIcon, name: LEVEL_UP.energyLabel(unlock.amount), home: 'energy' }
  }
  if (unlock.kind === 'plot') return { iconId: LEVEL_UP.plotIcon, name: LEVEL_UP.plotLabel, home: 'garden' }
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

  /** The name and its tag go first when the badge flies home: only the icon lands. */
  dropName(ms: number): void {
    this.scene.tweens.add({ targets: [this.name, ...this.tag.parts], alpha: 0, duration: ms })
  }

  hide(): void {
    this.scene.tweens.killTweensOf([this.container, this.name, ...this.tag.parts])
    this.container.setVisible(false)
  }
}
