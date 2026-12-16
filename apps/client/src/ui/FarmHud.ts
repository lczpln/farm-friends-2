import { energyAt, levelShare, levelSpan, unreadPayoutReis, type PlayerDoc } from '@ff2/shared'
import type { CountTiming } from './kit/feel'
import Phaser from 'phaser'
import { CLOCK, ENERGY_BAR, HUD_BOTTOM, HUD_MARGIN, MENU, XP_RING } from '../constants/hud'
import { FriendBook } from '../state/FriendBook'
import type { PlayerStore } from '../state/PlayerStore'
import { FriendsSheet } from './friends/FriendsSheet'
import { CoinPill } from './hud/CoinPill'
import { DayClock } from './hud/DayClock'
import { EnergyBar } from './hud/EnergyBar'
import { LevelMedal } from './hud/LevelMedal'
import type { Toast } from './kit/Toast'
import { GameMenu } from './menu/GameMenu'

/** What the HUD's menu needs from its scene. */
export interface FarmHudOptions {
  /** The player's character name (the menu's card). */
  playerName(): string
  /** Plays a sound by its id, at a pitch in semitones when given (GameAudio). */
  play(id: string, semitones?: number): void
  /** The menu is about to open: the scene closes what would sit under it (the bag, bubbles). */
  onMenuOpen(): void
}

/**
 * The farm's HUD (critique 04): at the top left the Nível medal, its gold ring filling with the level's XP, and the
 * energy bar in segments; at the top right the réis on their pill and the sun/moon clock. Every number that changes
 * has a place it goes to: XP flies into the ring, coins into the pill, energy spent swells the bar's lightning.
 *
 * The ring follows the XP the farmer has once it lands: the predicted harvest adds XP at once, but the ring waits for
 * the server's "+XP" to fly into it (`pulseLevel`), or catches up on its own after `XP_RING.catchUpMs`.
 *
 * A tap on the medal opens the menu (ui/menu/GameMenu: the player's card and the sound).
 */
export class FarmHud {
  private readonly medal: LevelMedal
  private readonly energy: EnergyBar
  private readonly coins: CoinPill
  /** How the next rise of the réis rolls: while paid coins fly in (set just before the pay shows). */
  private coinTiming: CountTiming | undefined
  private readonly clock: DayClock
  private readonly menu: GameMenu
  private readonly friends: FriendsSheet
  private catchUp?: Phaser.Time.TimerEvent

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly store: PlayerStore,
    options: FarmHudOptions,
  ) {
    const progress = store.doc.progress
    this.medal = new LevelMedal(scene, progress.level, levelShare(progress), () => this.toggleMenu(options))
    this.menu = new GameMenu(
      scene,
      () => ({ medalX: this.medal.centre().x, left: HUD_MARGIN, top: this.bottom + MENU.belowHud }),
      () => {
        const { level, xp } = this.store.doc.progress
        return { name: options.playerName(), farm: this.store.doc.farm.name, xp, span: levelSpan(level) }
      },
      (id, semitones) => options.play(id, semitones),
      (open) => this.medal.setRaised(open),
      () => this.openFriends(),
    )
    const book = FriendBook.of(scene.game)
    this.friends = new FriendsSheet(
      scene,
      book,
      (id) => options.play(id),
      () => this.menu.slideBack(),
      () => this.medal.setRaised(false),
    )
    const showRequests = () => {
      this.medal.setRequests(book.waiting)
      this.menu.setFriendRequests(book.waiting)
    }
    showRequests()
    const stopWatching = book.watch(showRequests)
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, stopWatching)
    this.energy = new EnergyBar(scene)
    // Réis Danilo paid count in only once he (or his note) tells the player: the coins fly in then.
    const shownReis = (doc: PlayerDoc) => doc.wallet.reis - unreadPayoutReis(doc)
    this.coins = new CoinPill(scene, shownReis(store.doc))
    this.clock = new DayClock(scene)
    store.watch(shownReis, (reis, before) => {
      this.coins.show(reis, before, this.coinTiming)
      this.coinTiming = undefined
    })
    store.watch(
      (doc) => doc.progress.xp,
      () => this.ringLater(),
    )
    store.watch(
      (doc) => doc.progress.level,
      () => this.ringLater(),
    )
    this.layout()
    const relayout = () => this.layout()
    scene.scale.on(Phaser.Scale.Events.RESIZE, relayout)
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => scene.scale.off(Phaser.Scale.Events.RESIZE, relayout))
    this.updateEnergy(store.now())
  }

  /** Whether a game object is part of the HUD (taps on it are not taps on the ground). */
  owns(gameObject: Phaser.GameObjects.GameObject): boolean {
    return (
      this.medal.owns(gameObject) ||
      this.energy.owns(gameObject) ||
      this.menu.owns(gameObject) ||
      this.friends.owns(gameObject)
    )
  }

  /** The menu or the friends sheet in its place is open. */
  get isMenuOpen(): boolean {
    return this.menu.isOpen || this.friends.isOpen
  }

  closeMenu(): void {
    this.menu.close()
    this.friends.close()
  }

  /** The friends sheet (scripted checks and previews read it). */
  get friendsSheet(): FriendsSheet {
    return this.friends
  }

  /** Shows a notice over the friends sheet while it is open (the dim would hide the toast), else on `toast`. */
  notify(toast: Toast, text: string, iconId: string): void {
    if (this.friends.isOpen) this.friends.notify(text, iconId)
    else toast.show(text, iconId)
  }

  /** The menu's Amigos row, once the menu is still (scripted checks tap there). */
  menuFriendsRow(): { x: number; y: number } | null {
    return this.menu.friendsRowCentre()
  }

  /** The menu's speaker, once the menu is still (scripted checks). */
  menuSoundButton(): { x: number; y: number } | null {
    return this.menu.soundButtonCentre()
  }

  /** The medal's middle on the screen (scripted checks tap it to open the menu). */
  medalCentre(): { x: number; y: number } {
    return this.medal.centre()
  }

  /** The bottom of the HUD on the screen: what floats over the world keeps below it. */
  get bottom(): number {
    return Math.max(HUD_BOTTOM, this.clock.bottom)
  }

  /** The next rise of the réis rolls over this (coins already on their way); a plain rise rolls at once. */
  rollNextRiseOver(timing: CountTiming): void {
    this.coinTiming = timing
  }

  /** The coin's centre on the screen (where flying coins land). */
  coinCentre(): { x: number; y: number } {
    return this.coins.coinCentre()
  }

  /** The Nível medal's centre on the screen (where a harvest's XP lands). */
  levelCentre(): { x: number; y: number } {
    return this.medal.centre()
  }

  private toggleMenu(options: FarmHudOptions): void {
    if (this.friends.isOpen) return this.friends.close()
    if (!this.menu.isOpen) options.onMenuOpen()
    this.menu.toggle()
  }

  /** The Amigos row: the menu slides away to the left and the friends sheet slides in from the right. */
  private openFriends(): void {
    this.menu.slideAway()
    this.friends.open(this.menu.placeNow())
  }

  /** XP landed in the ring: the medal swells and the ring fills to the XP the farmer has now. */
  pulseLevel(): void {
    this.medal.pulse()
    this.showRing()
  }

  /** The medal leaves the HUD while a new Nível is celebrated with its stand-in, and squashes back into place. */
  setMedalAway(away: boolean, land?: { scaleX: number; scaleY: number; ms: number }): void {
    this.medal.setAway(away, land)
  }

  /** The energy bar's lightning on the screen (where a bigger bar's unlock lands). */
  energyCentre(): { x: number; y: number } {
    return this.energy.iconCentre()
  }

  /** Energy was spent: the bar's lightning swells. */
  pulseEnergy(): void {
    this.energy.pulse()
  }

  /** An action was refused for no energy: the bar jolts and shows the "Sem energia" note. */
  refuseEnergy(): void {
    this.energy.refused()
  }

  /** Too few réis: the sum blinks red. */
  blinkCoinShort(times: number): void {
    this.coins.blinkShort(times)
  }

  /** Coins landed: the coin swells. */
  pulseCoin(): void {
    this.coins.pulse()
  }

  /** The energy at `now` (energy refills with time, so the scene's refresh calls this). */
  updateEnergy(now: number): void {
    const doc = this.store.doc
    this.energy.set(Math.floor(energyAt(doc.energy, now)), doc.energy.max)
  }

  /** The minute of the Brasília day the world's light shows (the clock's sun or moon). */
  updateClock(minuteOfDay: number): void {
    this.clock.update(minuteOfDay)
  }

  /** 'sol' or 'lua' (scripted checks). */
  get clockShown(): string {
    return this.clock.shown
  }

  /** The XP changed: the ring waits for the "+XP" to land, and catches up by itself if none comes. */
  private ringLater(): void {
    this.catchUp?.remove()
    this.catchUp = this.scene.time.delayedCall(XP_RING.catchUpMs, () => this.showRing())
  }

  private showRing(): void {
    this.catchUp?.remove()
    this.catchUp = undefined
    const progress = this.store.doc.progress
    this.medal.show(progress.level, levelShare(progress))
  }

  private layout(): void {
    const ringSize = this.medal.size
    const middleY = HUD_MARGIN + ringSize / 2
    this.medal.setCentre(HUD_MARGIN + ringSize / 2, middleY)
    this.energy.setTopLeft(HUD_MARGIN + ringSize - ENERGY_BAR.overlap, middleY - this.energy.height / 2)
    const right = this.scene.scale.width - HUD_MARGIN
    this.coins.setTopRight(right, HUD_MARGIN)
    this.clock.setTopRight(right, HUD_MARGIN + this.coins.height + CLOCK.gap)
  }
}
