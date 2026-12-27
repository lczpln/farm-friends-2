import type Phaser from 'phaser'
import { causoMemories, PUSH_EVENT, witnessedPandora, type CausoId, type EpochMs, type PlayerDoc } from '@ff2/shared'
import { accountGateway } from '../../account/gateway'
import { FRIENDS_ICON } from '../../constants/friends'
import { WIKI_ICON, WIKI_TEXT } from '../../constants/wiki'
import { WoodButton } from '../kit/WoodButton'
import { RedButton } from '../kit/RedButton'
import { albumLines, toolLines } from './profileData'
import { ProfileList } from './ProfileList'
import { CausoAlbum } from './CausoAlbum'
import { CAUSO_ALBUM } from '../../constants/causoAlbum'

import { SOUND, type SoundGroup } from '../../constants/audio'
import { CARPENTRY_SCENE, MENU_SCENE } from '../../constants/entryArt'
import { MENU, MENU_ICON, MENU_LAYER, MENU_TEXT } from '../../constants/hud'
import { REPUTATION_PAGE, REPUTATION_TEXT } from '../../constants/reputation'
import { LABEL_FONT_KEY, UI_DEPTH } from '../../constants/ui'
import { withLevel } from '../../audio/soundSettings'
import { SoundPrefs } from '../../state/SoundPrefs'
import { WoodSheet } from '../kit/WoodSheet'
import { addScreenText } from '../paperSlice'
import { ProfileRow } from './ProfileRow'
import { ReputationPage } from './ReputationPage'
import { CARD_REPUTATION_TOP, PLAYER_CARD_HEIGHT, PlayerCard, type PlayerCardInfo } from './PlayerCard'
import { SoundButton } from './SoundButton'
import { VolumeRow } from './VolumeRow'
import { MIC_LIGHT, MIC_LIGHT_OFF, MIC_OPEN } from '../../constants/micPictures'
import { VoiceChat } from '../../voice/VoiceChat'
import { ALERT_STROKE, ALERTS_OFF, ALERTS_ON } from '../../constants/alertPictures'
import { ALERTS_TEXT } from '../../constants/push'
import { PushAlerts } from '../../push/PushAlerts'
import { iconPicture } from '../icons'
import { ensurePixelTexture } from '../kit/pixelTexture'

/** Plays a sound by its id, at a pitch in semitones when given (GameAudio). */
type PlaySound = (id: string, semitones?: number) => void

const GROUPS: readonly { group: SoundGroup; icon: string }[] = [
  { group: 'music', icon: MENU_ICON.music },
  { group: 'ambience', icon: MENU_ICON.ambience },
  { group: 'effects', icon: MENU_ICON.effects },
]
/** The other players' voices have a row of their own, only where the device has voice (#662). */
const VOICE_GROUP: SoundGroup = 'voice'

/** "Sair da conta", as wide as the paper (screen px). */
const LOGOUT_HEIGHT = 36
/** A child page's top row: the back arrow and the title. */
const PAGE_TOP_HEIGHT = 36

const PAGE_TITLE = {
  tools: 'Ferramentas',
  album: 'Álbum de pesca',
  causos: CAUSO_ALBUM.title,
  settings: 'Configurações',
  reputation: REPUTATION_TEXT.label,
  profile: '',
} as const

/** Where the menu hangs: under the HUD medal's middle (its strap), its top left clear of the clock. */
export interface MenuAnchor {
  medalX: number
  left: number
  top: number
}

/** Profile and child pages share one sheet. Amigos brings its own sheet for search and gifting. */
export class GameMenu {
  private page: keyof typeof PAGE_TITLE = 'profile'
  private readonly links: ProfileRow[]
  private profileLinks: ProfileRow[] = []
  private readonly causosLink: ProfileRow
  private readonly causos: CausoAlbum
  private readonly back: WoodButton
  private readonly title: Phaser.GameObjects.BitmapText
  private readonly list: ProfileList
  private readonly reputation: ReputationPage
  private readonly rules: Phaser.GameObjects.Rectangle[]
  private readonly logout: RedButton
  private signingOut = false
  private readonly sheet: WoodSheet
  private readonly strap: Phaser.GameObjects.Image
  private anchor: MenuAnchor = { medalX: 0, left: 0, top: 0 }
  private readonly card: PlayerCard
  private readonly friends: ProfileRow
  private readonly wiki: ProfileRow
  private readonly divider: Phaser.GameObjects.Rectangle
  private readonly soundButton: SoundButton
  private readonly voice: VoiceChat | undefined
  /** Turns the voice chat on (to listen, the microphone stays muted) or off altogether. */
  private readonly voiceButton: SoundButton | undefined
  private readonly voiceWord: Phaser.GameObjects.BitmapText | undefined
  /** Notifications on this device; no switch where there can be none. */
  private readonly alerts: PushAlerts | undefined
  private readonly alertsButton: SoundButton
  private readonly alertsWord: Phaser.GameObjects.BitmapText
  /** Why the switch does nothing here, and what to do about it. */
  private readonly alertsHint: Phaser.GameObjects.BitmapText
  /** The harvests' own switch, there while the notifications are on. */
  private readonly harvestsButton: SoundButton
  private readonly harvestsWord: Phaser.GameObjects.BitmapText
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
    /** The Wiki row: the HUD opens the wiki's drawer, in the menu's place. */
    onWiki: () => void,
    private readonly player: () => PlayerDoc,
    private readonly now: () => EpochMs,
    private readonly readCauso: (id: CausoId) => void,
  ) {
    this.prefs = SoundPrefs.of(scene.game)
    this.sheet = new WoodSheet(scene, {
      layers: MENU_LAYER,
      frameKey: CARPENTRY_SCENE.frame,
      paperKey: CARPENTRY_SCENE.paper,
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
    this.friends = new ProfileRow(scene, () => {
      this.play(SOUND.tap)
      onFriends()
    })
    this.wiki = new ProfileRow(scene, () => this.isSettled && onWiki(), WIKI_ICON, WIKI_TEXT.title)
    this.causosLink = new ProfileRow(
      scene,
      () => this.visit('causos'),
      CAUSO_ALBUM.book,
      CAUSO_ALBUM.title,
      CAUSO_ALBUM.star,
    )
    this.links = [
      this.friends,
      new ProfileRow(scene, () => this.visit('tools'), 'perfil-ferramentas', 'Ferramentas'),
      new ProfileRow(scene, () => this.visit('album'), 'perfil-album', 'Álbum de pesca'),
      this.causosLink,
      this.wiki,
      new ProfileRow(scene, () => this.visit('settings'), 'perfil-ajustes', 'Configurações'),
    ]
    const width = this.sheet.frame.width - 2 * (MENU.border + MENU.padding)
    this.causos = new CausoAlbum(scene, width, (id) => this.visit('causos', id))
    this.card = new PlayerCard(scene, width, () => this.visit('reputation'))
    this.reputation = new ReputationPage(
      scene,
      width,
      () => this.sheet.layout(),
      () => this.play(SOUND.tap),
    )
    // A line between each row and the next.
    this.rules = this.links.slice(1).map(() =>
      scene.add
        .rectangle(0, 0, width, 1, MENU.divider.colour)
        .setOrigin(0)
        .setScrollFactor(0)
        .setDepth(UI_DEPTH + MENU_LAYER.slot),
    )
    this.back = new WoodButton(scene, FRIENDS_ICON.back, UI_DEPTH + MENU_LAYER.close, () =>
      this.visit(this.causos.reading ? 'causos' : 'profile'),
    )
    this.title = addScreenText(scene, LABEL_FONT_KEY).setDepth(UI_DEPTH + MENU_LAYER.content)
    const paperRoom = this.sheet.frame.height - 2 * (MENU.border + MENU.padding)
    this.list = new ProfileList(scene, width, paperRoom - PAGE_TOP_HEIGHT - MENU.divider.gap)
    this.logout = new RedButton(
      scene,
      'Sair da conta',
      { w: width, h: LOGOUT_HEIGHT },
      UI_DEPTH + MENU_LAYER.content,
      (pointer) => {
        if (this.isSettled && pointer.getDistance() < 10) void this.signOut()
      },
    )
    this.divider = scene.add
      .rectangle(0, 0, 1, MENU.divider.width, MENU.divider.colour)
      .setOrigin(0, 0)
      .setScrollFactor(0)
      .setDepth(UI_DEPTH + MENU_LAYER.slot)
    this.soundButton = new SoundButton(
      scene,
      { on: iconPicture(scene, MENU_ICON.soundOn), off: iconPicture(scene, MENU_ICON.soundOff) },
      () => this.toggleSound(),
    )
    this.soundWord = addScreenText(scene, LABEL_FONT_KEY, MENU_TEXT.sound).setDepth(UI_DEPTH + MENU_LAYER.content)
    this.rows = GROUPS.map(({ group, icon }) => ({
      group,
      row: new VolumeRow(scene, iconPicture(scene, icon), MENU_TEXT.groups[group], (level) =>
        this.setLevel(group, level),
      ),
    }))
    this.voice = VoiceChat.of(scene.game)
    if (this.voice) {
      ensurePixelTexture(scene, MIC_OPEN)
      ensurePixelTexture(scene, MIC_LIGHT)
      ensurePixelTexture(scene, MIC_LIGHT_OFF)
      this.voiceButton = new SoundButton(scene, { on: MIC_LIGHT, off: MIC_LIGHT_OFF }, () => this.toggleVoice())
      this.voiceWord = addScreenText(scene, LABEL_FONT_KEY, MENU_TEXT.groups.voice).setDepth(
        UI_DEPTH + MENU_LAYER.content,
      )
      this.rows.push({
        group: VOICE_GROUP,
        row: new VolumeRow(scene, MIC_OPEN, MENU_TEXT.groups.voice, (level) => this.setLevel(VOICE_GROUP, level)),
      })
      scene.events.once(
        'shutdown',
        this.voice.watch(() => this.showSettings()),
      )
    }
    this.alerts = PushAlerts.of(scene.game)
    for (const picture of [ALERTS_ON, ALERTS_OFF, ALERT_STROKE]) ensurePixelTexture(scene, picture)
    this.alertsButton = new SoundButton(scene, { on: ALERTS_ON, off: ALERTS_OFF }, () => void this.toggleAlerts())
    const word = (text: string) => addScreenText(scene, LABEL_FONT_KEY, text).setDepth(UI_DEPTH + MENU_LAYER.content)
    this.alertsWord = word(ALERTS_TEXT.setting)
    this.alertsHint = word('')
    const basket = iconPicture(scene, MENU_ICON.harvests)
    this.harvestsButton = new SoundButton(
      scene,
      { on: basket, off: basket, stroke: ALERT_STROKE },
      () => void this.toggleHarvests(),
    )
    this.harvestsWord = word(ALERTS_TEXT.harvests)
    if (this.alerts) {
      scene.events.once(
        'shutdown',
        this.alerts.watch(() => this.showSettings()),
      )
      void this.alerts.start()
    }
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
      this.links.some((row) => row.owns(gameObject)) ||
      this.causos.owns(gameObject) ||
      this.card.owns(gameObject) ||
      this.reputation.owns(gameObject) ||
      this.back.owns(gameObject) ||
      this.logout.owns(gameObject) ||
      this.soundButton.owns(gameObject) ||
      this.voiceButton?.owns(gameObject) ||
      this.alertsButton.owns(gameObject) ||
      this.harvestsButton.owns(gameObject) ||
      this.rows.some(({ row }) => row.owns(gameObject))
    )
  }

  /** The speaker's middle on the screen, once the menu is still (scripted checks tap there). */
  soundButtonCentre(): { x: number; y: number } | null {
    return this.isSettled && this.page === 'settings' ? this.soundButton.centre() : null
  }

  /** The Amigos row's middle on the screen, once the menu is still (scripted checks tap there). */
  friendsRowCentre(): { x: number; y: number } | null {
    return this.isSettled && this.page === 'profile' ? this.friends.centre() : null
  }

  /** The Wiki row's middle on the screen, once the menu is still (scripted checks tap there). */
  wikiRowCentre(): { x: number; y: number } | null {
    return this.isSettled && this.page === 'profile' ? this.wiki.centre() : null
  }

  /** Friend requests waiting for an answer: the Amigos row's red count. */
  setFriendRequests(waiting: number): void {
    this.friends.setCount(waiting)
  }

  /** The score or the XP moved while the menu is open. */
  refresh(): void {
    if (this.isOpen && this.page === 'reputation') this.reputation.show(this.player(), this.now())
    if (!this.isOpen || this.page !== 'profile') return
    this.card.show(this.info())
    this.showLinks(true)
    this.sheet.layout()
  }

  /** The friends sheet or the wiki takes the menu's place: the menu slides out to the left, quietly. */
  slideAway(): void {
    this.sheet.slideOut(-1)
  }

  /** Back from the friends sheet: the menu slides in again from the left. */
  slideBack(): void {
    this.page = 'profile'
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

  open(memory?: CausoId): void {
    if (this.isOpen) return
    this.page = memory ? 'causos' : 'profile'
    if (memory) this.title.setText(this.openAlbum(memory))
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

  private async signOut() {
    if (this.signingOut) return
    this.signingOut = true
    this.logout.setLabel('Saindo...')
    try {
      await this.alerts?.leave()
      await accountGateway().signOut()
      window.location.replace(window.location.pathname)
    } catch {
      this.signingOut = false
      this.logout.setLabel('Tente de novo')
    }
  }
  private openAlbum(memory?: CausoId) {
    const doc = this.player()
    const title = this.causos.show(causoMemories(doc), memory, doc.story.unreadCausos)
    if (memory && this.causos.reading && doc.story.unreadCausos?.includes(memory)) this.readCauso(memory)
    return title
  }
  private visit(page: GameMenu['page'], memory?: CausoId) {
    if (!this.isSettled) return
    const opening = page === 'causos' && !this.causos.reading
    this.play(opening && this.scene.cache.audio.exists(SOUND.letter) ? SOUND.letter : SOUND.tap)
    this.page = page
    this.title.setText(page === 'causos' ? this.openAlbum(memory) : PAGE_TITLE[page])
    if (page === 'reputation') {
      this.reputation.open(this.player(), this.now(), CARD_REPUTATION_TOP - PAGE_TOP_HEIGHT - REPUTATION_PAGE.top)
    }
    if (page === 'tools') this.list.show(toolLines(this.player().tools))
    if (page === 'album') this.list.show(albumLines(this.player().fishing, witnessedPandora(this.player())))
    this.setContentVisible(true)
    this.sheet.layout()
  }
  private toggleSound(): void {
    const on = !this.prefs.settings.on
    this.prefs.set({ ...this.prefs.settings, on })
    this.showSettings()
    // Heard only when it comes back on (the manager is muted otherwise).
    this.play(SOUND.tap)
  }

  private toggleVoice(): void {
    if (!this.voice) return
    this.voice.setOn(!this.voice.isOn)
    this.play(SOUND.tap)
  }

  private async toggleAlerts(): Promise<void> {
    if (!this.alerts) return
    this.play(SOUND.tap)
    if (this.alerts.state === 'on') await this.alerts.turnOff()
    else await this.alerts.turnOn()
  }

  private async toggleHarvests(): Promise<void> {
    this.play(SOUND.tap)
    await this.alerts?.toggle(PUSH_EVENT.harvest)
  }

  /** The switch and its words, where this device can have notifications. */
  private showAlerts(visible: boolean): void {
    const state = this.alerts?.state ?? 'none'
    const shown = visible && state !== 'none'
    this.alertsButton.show(state === 'on')
    this.alertsButton.setVisible(shown)
    this.alertsWord.setVisible(shown)
    this.alertsHint.setText(state === 'install' || state === 'blocked' ? ALERTS_TEXT.hint[state] : '').setVisible(shown)
    this.harvestsButton.setVisible(visible && state === 'on')
    this.harvestsButton.show(this.alerts?.wants(PUSH_EVENT.harvest) === true)
    this.harvestsWord.setVisible(visible && state === 'on')
  }

  private setLevel(group: SoundGroup, level: number): void {
    this.prefs.set(withLevel(this.prefs.settings, group, level))
    this.play(SOUND.tap, level)
  }

  private showSettings(): void {
    const { on, levels } = this.prefs.settings
    this.soundButton.show(on)
    this.voiceButton?.show(this.voice?.isOn === true)
    for (const { group, row } of this.rows) row.setLevel(levels[group])
    this.showAlerts(this.isOpen && this.page === 'settings')
    if (this.isOpen) this.sheet.layout()
  }

  private showLinks(visible: boolean): void {
    const unlocked = visible && causoMemories(this.player()).length > 0
    if (unlocked) this.causosLink.setCount(this.player().story.unreadCausos?.length ?? 0)
    this.profileLinks = unlocked ? this.links : this.links.filter((row) => row !== this.causosLink)
    for (const row of this.links) row.setVisible(visible && (row !== this.causosLink || unlocked))
    this.rules.forEach((rule, i) => rule.setVisible(visible && i < this.profileLinks.length - 1))
  }

  private setContentVisible(visible: boolean): void {
    const main = visible && this.page === 'profile',
      sound = visible && this.page === 'settings'
    this.card.setVisible(main)
    this.showLinks(main)
    if (!visible || this.page !== 'causos') this.causos.clear()
    this.logout.setVisible(sound)
    this.back.setVisible(visible && !main)
    this.title.setVisible(visible && !main)
    this.list.setVisible(visible && (this.page === 'tools' || this.page === 'album'))
    this.reputation.setVisible(visible && this.page === 'reputation')
    this.strap.setVisible(visible)
    this.divider.setVisible(visible && !main && this.page !== 'reputation')
    this.soundButton.setVisible(sound)
    this.soundWord.setVisible(sound)
    this.voiceButton?.setVisible(sound)
    this.voiceWord?.setVisible(sound)
    for (const { row } of this.rows) row.setVisible(sound)
    this.showAlerts(sound)
  }

  /** Lays the paper's content out with the frame's top left at (x, y), at the motion's fade. */
  private layout(x: number, y: number, alpha: number): void {
    const left = x + MENU.border + MENU.padding
    const right = x + this.sheet.frame.width - MENU.border - MENU.padding
    // The strap runs from under the medal into the frame's top, so the sheet hangs from it.
    this.strap.setPosition(this.anchor.medalX, y + MENU.border).setAlpha(alpha)
    let top = y + MENU.border + MENU.padding
    const bottom = y + this.sheet.frame.height - MENU.border - MENU.padding
    if (this.page === 'profile') {
      this.card.layout(left, top, alpha)
      top += PLAYER_CARD_HEIGHT + MENU.sectionGap
      const step = Math.floor((bottom - top) / this.profileLinks.length)
      for (const [i, row] of this.profileLinks.entries()) {
        row.setTopLeft(left, top, right, alpha, step)
        top += step
        this.rules[i]?.setPosition(left, top - Math.round((step - row.size) / 2)).setAlpha(alpha)
      }
      return
    }
    const topMiddle = top + PAGE_TOP_HEIGHT / 2
    this.back.setCentre(left + this.back.size / 2, topMiddle, alpha)
    this.title.setPosition(left + this.back.size + 14, topMiddle - this.title.height / 2).setAlpha(alpha)
    top += PAGE_TOP_HEIGHT
    if (this.page === 'reputation') {
      this.reputation.layout(left, top + REPUTATION_PAGE.top, alpha)
      return
    }

    const dividerY = top + Math.round(MENU.divider.gap / 2)
    this.divider
      .setPosition(left, dividerY)
      .setSize(right - left, MENU.divider.width)
      .setAlpha(alpha)
    top += MENU.divider.gap

    if (this.page === 'causos') {
      this.causos.place(left, top, alpha)
      return
    }

    if (this.page !== 'settings') {
      this.list.place(left, top, alpha)
      return
    }
    this.soundButton.setTopLeft(left, top, alpha)
    const soundMiddle = top + Math.round(MENU.sound.row / 2)
    this.soundWord
      .setPosition(
        left + this.soundButton.size + MENU.sound.iconGap,
        soundMiddle - Math.round(this.soundWord.height / 2),
      )
      .setAlpha(alpha)
    const middle = Math.round((left + right) / 2)
    this.voiceButton?.setTopLeft(middle, top, alpha)
    this.voiceWord
      ?.setPosition(
        middle + this.soundButton.size + MENU.sound.iconGap,
        soundMiddle - Math.round(this.voiceWord.height / 2),
      )
      .setAlpha(alpha)
    top += MENU.sound.row + MENU.sectionGap

    this.logout.setCentre((left + right) / 2, bottom - this.logout.height / 2).setAlpha(alpha)

    for (const { group, row } of this.rows) {
      const heard = this.prefs.settings.on && (group !== VOICE_GROUP || this.voice?.isOn === true)
      row.setTopLeft(left, top, alpha * (heard ? 1 : MENU.volume.mutedAlpha))
      top += MENU.volume.row + MENU.volume.rowGap
    }

    const wordsLeft = left + this.alertsButton.size + MENU.sound.iconGap
    // Alone the word stands at the button's middle; a hint goes on under it, towards the empty foot of the page.
    const wordTop = this.alertsHint.text ? 0 : Math.round((this.alertsButton.size - this.alertsWord.height) / 2)
    this.alertsButton.setTopLeft(left, top, alpha)
    this.alertsWord.setPosition(wordsLeft, top + wordTop).setAlpha(alpha)
    this.alertsHint
      .setPosition(wordsLeft, this.alertsWord.y + this.alertsWord.height)
      .setAlpha(alpha * MENU.card.farmAlpha)
    top += this.alertsButton.size + MENU.volume.rowGap
    // Under the word, not the button: it is a part of the notifications.
    this.harvestsButton.setTopLeft(wordsLeft, top, alpha)
    this.harvestsWord
      .setPosition(
        wordsLeft + this.harvestsButton.size + MENU.sound.iconGap,
        top + Math.round((this.harvestsButton.size - this.harvestsWord.height) / 2),
      )
      .setAlpha(alpha)
  }
}
