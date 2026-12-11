import type Phaser from 'phaser'
import { SOUND, type SoundGroup } from '../../constants/audio'
import { MENU_SCENE } from '../../constants/entryArt'
import { MENU, MENU_ICON, MENU_LAYER, MENU_TEXT } from '../../constants/hud'
import { LABEL_FONT_KEY, UI_DEPTH } from '../../constants/ui'
import { withLevel } from '../../audio/soundSettings'
import { SoundPrefs } from '../../state/SoundPrefs'
import { WoodSheet } from '../kit/WoodSheet'
import { addScreenText } from '../paperSlice'
import { PlayerCard, type PlayerCardInfo } from './PlayerCard'
import { SoundButton } from './SoundButton'
import { VolumeRow } from './VolumeRow'

/** Plays a sound by its id, at a pitch in semitones when given (GameAudio). */
type PlaySound = (id: string, semitones?: number) => void

const GROUPS: readonly { group: SoundGroup; icon: string }[] = [
  { group: 'music', icon: MENU_ICON.music },
  { group: 'ambience', icon: MENU_ICON.ambience },
  { group: 'effects', icon: MENU_ICON.effects },
]

/**
 * The menu a tap on the Nível medal opens (Lucas 2026-12-11): a wood sheet that drops from the medal with the
 * player's card on top and the sound under it. The speaker turns all sound on or off; each group's slot sets its
 * volume, and every change ticks (higher for a louder level) so the player hears it. Settings are the game's
 * (state/SoundPrefs), kept in this browser.
 */
export class GameMenu {
  private readonly sheet: WoodSheet
  private readonly card: PlayerCard
  private readonly divider: Phaser.GameObjects.Rectangle
  private readonly soundButton: SoundButton
  private readonly soundWord: Phaser.GameObjects.BitmapText
  private readonly rows: { group: SoundGroup; row: VolumeRow }[]
  private readonly prefs: SoundPrefs

  constructor(
    private readonly scene: Phaser.Scene,
    /** The medal's middle and its ring's radius: the sheet hangs under it. */
    private readonly medal: () => { x: number; y: number; radius: number },
    private readonly info: () => PlayerCardInfo,
    private readonly play: PlaySound,
  ) {
    this.prefs = SoundPrefs.of(scene.game)
    this.sheet = new WoodSheet(scene, {
      layers: MENU_LAYER,
      frameKey: MENU_SCENE.frame,
      paperKey: MENU_SCENE.paper,
      border: MENU.border,
      from: 'above',
      layout: (x, y, alpha) => this.layout(x, y, alpha),
      onClose: () => this.play(SOUND.close),
      onHidden: () => this.setContentVisible(false),
    })
    this.card = new PlayerCard(scene)
    this.divider = scene.add
      .rectangle(0, 0, 1, MENU.divider.width, MENU.divider.colour)
      .setOrigin(0, 0)
      .setScrollFactor(0)
      .setDepth(UI_DEPTH + MENU_LAYER.slot)
    this.soundButton = new SoundButton(scene, () => this.toggleSound())
    this.soundWord = addScreenText(scene, LABEL_FONT_KEY, MENU_TEXT.sound).setDepth(UI_DEPTH + MENU_LAYER.content)
    this.rows = GROUPS.map(({ group, icon }) => ({
      group,
      row: new VolumeRow(scene, icon, MENU_TEXT.groups[group], (level) => this.setLevel(group, level)),
    }))
    this.setContentVisible(false)
  }

  get isOpen(): boolean {
    return this.sheet.isOpen
  }

  /** Open and done dropping in (scripted checks aim only at a still menu). */
  get isSettled(): boolean {
    return this.sheet.isSettled
  }

  owns(gameObject: Phaser.GameObjects.GameObject): boolean {
    return (
      this.sheet.owns(gameObject) ||
      this.soundButton.owns(gameObject) ||
      this.rows.some(({ row }) => row.owns(gameObject))
    )
  }

  /** The speaker's middle on the screen, once the menu is still (scripted checks tap there). */
  soundButtonCentre(): { x: number; y: number } | null {
    return this.isSettled ? this.soundButton.centre() : null
  }

  toggle(): void {
    if (this.isOpen) this.close()
    else this.open()
  }

  open(): void {
    if (this.isOpen) return
    this.card.show(this.info())
    this.showSettings()
    this.setContentVisible(true)
    const medal = this.medal()
    this.sheet.show({ x: medal.x - medal.radius, y: medal.y + medal.radius + MENU.belowMedal })
    this.play(SOUND.open)
  }

  close(): void {
    this.sheet.hide()
  }

  private toggleSound(): void {
    const on = !this.prefs.settings.on
    this.prefs.set({ ...this.prefs.settings, on })
    this.showSettings()
    // Heard only when it comes back on (the manager is muted otherwise).
    this.play(SOUND.tap)
  }

  private setLevel(group: SoundGroup, level: number): void {
    this.prefs.set(withLevel(this.prefs.settings, group, level))
    this.play(SOUND.tap, level)
  }

  private showSettings(): void {
    const { on, levels } = this.prefs.settings
    this.soundButton.show(on)
    for (const { group, row } of this.rows) row.setLevel(levels[group])
    if (this.isOpen) this.sheet.layout()
  }

  private setContentVisible(visible: boolean): void {
    this.card.setVisible(visible)
    this.divider.setVisible(visible)
    this.soundButton.setVisible(visible)
    this.soundWord.setVisible(visible)
    for (const { row } of this.rows) row.setVisible(visible)
  }

  /** Lays the paper's content out with the frame's top left at (x, y), at the motion's fade. */
  private layout(x: number, y: number, alpha: number): void {
    const left = x + MENU.border + MENU.padding
    const right = x + this.sheet.frame.width - MENU.border - MENU.padding
    let top = y + MENU.border + MENU.padding
    this.card.layout(left, right, top, alpha)
    top += MENU.card.height

    const dividerY = top + Math.round(MENU.divider.gap / 2)
    this.divider
      .setPosition(left, dividerY)
      .setSize(right - left, MENU.divider.width)
      .setAlpha(alpha)
    top += MENU.divider.gap

    this.soundButton.setTopLeft(left, top, alpha)
    const soundMiddle = top + Math.round(MENU.sound.row / 2)
    this.soundWord
      .setPosition(
        left + this.soundButton.size + MENU.sound.iconGap,
        soundMiddle - Math.round(this.soundWord.height / 2),
      )
      .setAlpha(alpha)
    top += MENU.sound.row + MENU.sectionGap

    const rowAlpha = alpha * (this.prefs.settings.on ? 1 : MENU.volume.mutedAlpha)
    for (const { row } of this.rows) {
      row.setTopLeft(left, top, rowAlpha)
      top += MENU.volume.row + MENU.volume.rowGap
    }
  }
}
