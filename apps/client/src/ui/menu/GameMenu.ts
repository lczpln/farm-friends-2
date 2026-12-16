import type Phaser from 'phaser'
import { SOUND, type SoundGroup } from '../../constants/audio'
import { MENU_SCENE } from '../../constants/entryArt'
import { MENU, MENU_ICON, MENU_LAYER, MENU_TEXT } from '../../constants/hud'
import { LABEL_FONT_KEY, UI_DEPTH } from '../../constants/ui'
import { withLevel } from '../../audio/soundSettings'
import { SoundPrefs } from '../../state/SoundPrefs'
import { WoodSheet } from '../kit/WoodSheet'
import { addScreenText } from '../paperSlice'
import { FriendsRow } from './FriendsRow'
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

/** Where the menu hangs: under the HUD medal's middle (its strap), its top left clear of the clock. */
export interface MenuAnchor {
  medalX: number
  left: number
  top: number
}

/**
 * The menu a tap on the Nível medal opens (Lucas 2026-12-11): a wood sheet hung from the medal by a wood strap, with
 * the player's card on top and the sound under it. The speaker turns all sound on or off; each group's slot sets its
 * volume, and every change ticks (higher for a louder level) so the player hears it. Settings are the game's
 * (state/SoundPrefs), kept in this browser.
 */
export class GameMenu {
  private readonly sheet: WoodSheet
  private readonly strap: Phaser.GameObjects.Image
  private anchor: MenuAnchor = { medalX: 0, left: 0, top: 0 }
  private readonly card: PlayerCard
  private readonly friends: FriendsRow
  private readonly divider: Phaser.GameObjects.Rectangle
  private readonly soundButton: SoundButton
  private readonly soundWord: Phaser.GameObjects.BitmapText
  private readonly rows: { group: SoundGroup; row: VolumeRow }[]
  private readonly prefs: SoundPrefs

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly place: () => MenuAnchor,
    private readonly info: () => PlayerCardInfo,
    private readonly play: PlaySound,
    /** The menu opens or starts to close (the HUD raises and lights its medal while it is open). */
    private readonly onOpenChange: (open: boolean) => void,
    /** The Amigos row: the HUD slides the friends sheet in, in the menu's place. */
    onFriends: () => void,
  ) {
    this.prefs = SoundPrefs.of(scene.game)
    this.sheet = new WoodSheet(scene, {
      layers: MENU_LAYER,
      frameKey: MENU_SCENE.frame,
      paperKey: MENU_SCENE.paper,
      border: MENU.border,
      from: 'above',
      dimAlpha: MENU.dimAlpha,
      layout: (x, y, alpha) => this.layout(x, y, alpha),
      onClose: () => {
        this.play(SOUND.close)
        this.onOpenChange(false)
      },
      onHidden: () => this.setContentVisible(false),
    })
    this.strap = scene.add
      .image(0, 0, MENU_SCENE.strap)
      .setOrigin(0.5, 1)
      .setScrollFactor(0)
      .setDepth(UI_DEPTH + MENU_LAYER.strap)
    this.card = new PlayerCard(scene)
    this.friends = new FriendsRow(scene, () => {
      this.play(SOUND.tap)
      onFriends()
    })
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
      this.friends.owns(gameObject) ||
      this.soundButton.owns(gameObject) ||
      this.rows.some(({ row }) => row.owns(gameObject))
    )
  }

  /** The speaker's middle on the screen, once the menu is still (scripted checks tap there). */
  soundButtonCentre(): { x: number; y: number } | null {
    return this.isSettled ? this.soundButton.centre() : null
  }

  /** The Amigos row's middle on the screen, once the menu is still (scripted checks tap there). */
  friendsRowCentre(): { x: number; y: number } | null {
    return this.isSettled ? this.friends.centre() : null
  }

  /** Friend requests waiting for an answer: the Amigos row's red count. */
  setFriendRequests(waiting: number): void {
    this.friends.setCount(waiting)
  }

  /** The friends sheet takes the menu's place: the menu slides out to the left, quietly. */
  slideAway(): void {
    this.sheet.slideOut(-1)
  }

  /** Back from the friends sheet: the menu slides in again from the left. */
  slideBack(): void {
    this.card.show(this.info())
    this.showSettings()
    this.setContentVisible(true)
    this.anchor = this.place()
    this.sheet.slideIn({ x: this.anchor.left, y: this.anchor.top }, -1)
  }

  /** Where the menu hangs now (the friends sheet hangs in the same place). */
  placeNow(): MenuAnchor {
    return this.place()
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
    this.anchor = this.place()
    this.onOpenChange(true)
    this.sheet.show({ x: this.anchor.left, y: this.anchor.top })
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
    this.friends.setVisible(visible)
    this.strap.setVisible(visible)
    this.divider.setVisible(visible)
    this.soundButton.setVisible(visible)
    this.soundWord.setVisible(visible)
    for (const { row } of this.rows) row.setVisible(visible)
  }

  /** Lays the paper's content out with the frame's top left at (x, y), at the motion's fade. */
  private layout(x: number, y: number, alpha: number): void {
    const left = x + MENU.border + MENU.padding
    const right = x + this.sheet.frame.width - MENU.border - MENU.padding
    // The strap runs from under the medal into the frame's top, so the sheet hangs from it.
    this.strap.setPosition(this.anchor.medalX, y + MENU.border).setAlpha(alpha)
    let top = y + MENU.border + MENU.padding
    this.card.layout(left, top, alpha)
    top += MENU.card.height + MENU.sectionGap
    this.friends.setTopLeft(left, top, right, alpha)
    top += MENU.friendsRow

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
