import { cropOfSeed, type LevelUnlock } from '@ff2/shared'
import type Phaser from 'phaser'
import { HUD_FONT_KEY, ICONS_KEY } from '../../constants/entry'
import { LEVEL_UP } from '../../constants/levelUp'
import { UI_DEPTH } from '../../constants/ui'
import { iconFrame } from '../icons'

/** Where an unlock goes when the show ends: into the Bolsa (a seed) or the energy bar (more room in it). */
export type UnlockHome = 'bag' | 'energy'

/** What one unlock shows: its icon, its short name, and where it goes. */
export function unlockLook(unlock: LevelUnlock): { iconId: string; name: string; home: UnlockHome } {
  if (unlock.kind === 'energy') {
    return { iconId: LEVEL_UP.energyIcon, name: LEVEL_UP.energyLabel(unlock.amount), home: 'energy' }
  }
  return { iconId: unlock.seedId, name: cropOfSeed(unlock.seedId)?.name ?? unlock.seedId, home: 'bag' }
}

/**
 * One thing a new Nível opened, as the level-up shows it: its icon at twice its size with its name under it, in the
 * HUD's filled face. Placed by the icon's middle; the name keeps its glyphs on whole pixels.
 */
export class UnlockBadge {
  readonly container: Phaser.GameObjects.Container
  private readonly icon: Phaser.GameObjects.Image
  private readonly name: Phaser.GameObjects.BitmapText
  home: UnlockHome = 'bag'

  constructor(private readonly scene: Phaser.Scene) {
    this.icon = scene.add.image(0, 0, ICONS_KEY).setScale(LEVEL_UP.unlockIconScale)
    this.name = scene.add.bitmapText(0, 0, HUD_FONT_KEY, '')
    this.container = scene.add
      .container(0, 0, [this.icon, this.name])
      .setScrollFactor(0)
      .setDepth(UI_DEPTH + LEVEL_UP.layer.unlock)
      .setVisible(false)
  }

  show(unlock: LevelUnlock): void {
    const look = unlockLook(unlock)
    this.home = look.home
    this.icon.setFrame(iconFrame(this.scene, look.iconId))
    this.name.setText(look.name).setAlpha(1)
    const iconHalf = Math.round(this.icon.displayHeight / 2)
    this.name.setPosition(-Math.round(this.name.width / 2), iconHalf + LEVEL_UP.labelGap)
    this.container.setScale(1).setAlpha(1).setVisible(true)
  }

  /** The name goes first when the badge flies home: only the icon lands. */
  dropName(ms: number): void {
    this.scene.tweens.add({ targets: this.name, alpha: 0, duration: ms })
  }

  hide(): void {
    this.scene.tweens.killTweensOf([this.container, this.name])
    this.container.setVisible(false)
  }
}
