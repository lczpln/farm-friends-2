import { energyAt } from '@ff2/shared'
import type Phaser from 'phaser'
import { ICONS_KEY } from '../constants/entry'
import { COIN_ICON, HUD_BAR, HUD_TEXT, LABEL_FONT_KEY, UI_DEPTH } from '../constants/ui'
import type { PlayerStore } from '../state/PlayerStore'
import { iconFrame } from './icons'
import { countUp, pulseFeel } from './kit/feel'
import { addPaperSlice, addScreenText } from './paperSlice'

/**
 * The farm's top bar (information only, interface doc): energy now / max, réis and the Nível. Fixed to the screen
 * at the top left. Réis and Nível redraw only when they change (réis count up to a gain, and their icon swells);
 * energy is checked on the scene's refresh and redrawn only when its text changes.
 */
export class FarmHud {
  private readonly panel: Phaser.GameObjects.NineSlice
  private readonly energyIcon: Phaser.GameObjects.Image
  private readonly energy: Phaser.GameObjects.BitmapText
  private readonly coinIcon: Phaser.GameObjects.Image
  private readonly reis: Phaser.GameObjects.BitmapText
  private readonly level: Phaser.GameObjects.BitmapText
  private reisCount?: Phaser.Tweens.Tween

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly store: PlayerStore,
  ) {
    this.panel = addPaperSlice(scene, HUD_BAR.height, HUD_BAR.height)
    const icon = (id: string) =>
      scene.add
        .image(0, 0, ICONS_KEY, iconFrame(scene, id))
        .setScrollFactor(0)
        .setDepth(UI_DEPTH + 1)
    this.energyIcon = icon('energia')
    this.energy = addScreenText(scene, LABEL_FONT_KEY)
    this.coinIcon = icon(COIN_ICON)
    this.reis = addScreenText(scene, LABEL_FONT_KEY, String(store.doc.wallet.reis))
    this.level = addScreenText(scene, LABEL_FONT_KEY, this.levelText(store.doc.progress.level))
    store.watch(
      (doc) => doc.wallet.reis,
      (reis, before) => this.showReis(reis, before),
    )
    store.watch(
      (doc) => doc.progress.level,
      (level) => {
        this.level.setText(this.levelText(level))
        this.layout()
        pulseFeel(scene, [this.level])
      },
    )
    this.updateEnergy(store.now())
  }

  /** The coin's centre on the screen (where flying coins land). */
  coinCentre(): { x: number; y: number } {
    return { x: this.coinIcon.x, y: this.coinIcon.y }
  }

  /** The Nível's centre on the screen (where a harvest's XP lands). */
  levelCentre(): { x: number; y: number } {
    return { x: Math.round(this.level.x + this.level.width / 2), y: Math.round(this.level.y + this.level.height / 2) }
  }

  /** XP landed: the Nível swells. */
  pulseLevel(): void {
    pulseFeel(this.scene, [this.level])
  }

  /** Energy was spent: its icon swells. */
  pulseEnergy(): void {
    pulseFeel(this.scene, [this.energyIcon])
  }

  /** Coins landed: the coin swells. */
  pulseCoin(): void {
    pulseFeel(this.scene, [this.coinIcon])
  }

  /** The text of the energy at `now` (energy refills with time, so the scene's refresh calls this). */
  updateEnergy(now: number): void {
    const doc = this.store.doc
    const energy = `${Math.floor(energyAt(doc.energy, now))}/${doc.energy.max}`
    if (energy === this.energy.text) return
    this.energy.setText(energy)
    this.layout()
  }

  private levelText(level: number): string {
    return `${HUD_TEXT.level} ${level}`
  }

  /** A gain counts up; a cost shows at once. */
  private showReis(reis: number, before: number): void {
    this.reisCount?.stop()
    const show = (value: number) => {
      this.reis.setText(String(value))
      this.layout()
    }
    if (reis > before) this.reisCount = countUp(this.scene, before, reis, show)
    else {
      show(reis)
      pulseFeel(this.scene, [this.coinIcon])
    }
  }

  private layout(): void {
    const { margin, height, padding, iconGap, groupGap, iconSize } = HUD_BAR
    const middle = margin + height / 2
    const textTop = (text: Phaser.GameObjects.BitmapText) => Math.round(middle - text.height / 2)
    let x = margin + padding
    for (const [icon, text] of [
      [this.energyIcon, this.energy],
      [this.coinIcon, this.reis],
      [undefined, this.level],
    ] as const) {
      if (icon) {
        // Icons sit by their centre so they can swell in place.
        icon.setPosition(x + iconSize / 2, Math.round(middle))
        x += iconSize + iconGap
      }
      text.setPosition(x, textTop(text))
      x += text.width + groupGap
    }
    this.panel.setPosition(margin, margin).setSize(x - groupGap + padding - margin, height)
  }
}
