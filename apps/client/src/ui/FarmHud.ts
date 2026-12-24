import { THEFT_DISC } from '../constants/theft'
import { DESKTOP_HUD_MARGIN, isDesktopLayout } from '../constants/render'
import {
  energyAt,
  farmInstruments,
  levelShare,
  levelSpan,
  unreadPayoutReis,
  giftsLeft,
  reputationOf,
  type PlayerDoc,
  type SkyReading,
  type WeatherGauges,
} from '@ff2/shared'
import type { CountTiming } from './kit/feel'
import Phaser from 'phaser'
import { SOUND } from '../constants/audio'
import {
  CLOCK,
  ENERGY_BAR,
  HUD_ARRIVED,
  HUD_BOTTOM,
  HUD_MARGIN,
  MENU,
  RESTED_RING,
  WEATHER_PANEL,
  XP_RING,
} from '../constants/hud'
import { FriendBook } from '../state/FriendBook'
import type { PlayerStore } from '../state/PlayerStore'
import { FriendsSheet } from './friends/FriendsSheet'
import { CoinPill } from './hud/CoinPill'
import { showBalanceChange } from './kit/ShopExchange'
import { DayClock } from './hud/DayClock'
import { TheftTag } from './hud/TheftTag'
import { theftCounts, type TheftCounts } from './theft/theftCounts'
import { TheftPanel } from './theft/TheftPanel'
import { EnergyBar } from './hud/EnergyBar'
import { restedReach } from './hud/hudMath'
import { LevelMedal, type RingFill } from './hud/LevelMedal'
import type { Toast } from './kit/Toast'
import { GameMenu } from './menu/GameMenu'
import { WeatherPanel } from './weather/WeatherPanel'
import { WikiDrawer } from './wiki/WikiDrawer'
import { weatherKindOf } from '../world/weatherLook'

/** The sky the HUD shows (a scene's SkyWatch): the reading of now and, on the own farm, the instruments' gauges. */
/** A part another feature puts over the game. */
export interface HudGuest {
  owns: (gameObject: Phaser.GameObjects.GameObject) => boolean
}

export interface HudSky {
  readonly reading: SkyReading | undefined
  readonly gauges: WeatherGauges | undefined
}

/** What the HUD's menu needs from its scene. */
export interface FarmHudOptions {
  /** The player's character name (the menu's card). */
  playerName(): string
  /** Plays a sound by its id, at a pitch in semitones when given (GameAudio). */
  play(id: string, semitones?: number): void
  /** The menu is about to open: the scene closes what would sit under it (the bag, bubbles). */
  onMenuOpen(): void
  /** Presentear on the friends list (#195): the scene opens the Bolsa to pick a gift for that friend. */
  gift(name: string): void
}

/**
 * The farm's HUD (critique 04): at the top left the Nível medal, its gold ring filling with the level's XP, and the
 * energy bar in segments; at the top right the réis on their pill and the sun/moon clock. Every number that changes
 * has a place it goes to: XP flies into the ring, coins into the pill, energy spent swells the bar's lightning.
 *
 * The ring follows the XP the farmer has once it lands: the predicted harvest adds XP at once, but the ring waits for
 * the server's "+XP" to fly into it (`pulseLevel`), or catches up on its own after `XP_RING.catchUpMs`.
 *
 * Rested XP (#143) is a lime stretch after the gold. A pool that grew by RESTED_RING.growFromShare of the level or more
 * since the ring last showed it (the game remembers that across scenes) grows in once the map is in (`arrived`), with
 * the XP sound pitched up; a smaller one is just there.
 *
 * A tap on the medal opens the menu (ui/menu/GameMenu: the player's card and the sound).
 */
export class FarmHud {
  private readonly medal: LevelMedal
  private readonly energy: EnergyBar
  private readonly coins: CoinPill
  private clearChange?: () => void
  /** While the balance is held: what it was and what it became meanwhile. */
  private held?: { change?: { reis: number; before: number } }
  /** How the next rise of the réis rolls: while paid coins fly in (set just before the pay shows). */
  private coinTiming: CountTiming | undefined
  private readonly clock: DayClock
  private readonly theftTag: TheftTag
  private readonly theftPanel: TheftPanel
  private readonly weather: WeatherPanel
  /** The sky's reading and gauges last shown (a new one refreshes an open panel). */
  private skyShown: { reading: SkyReading | undefined; gauges: WeatherGauges | undefined } = {
    reading: undefined,
    gauges: undefined,
  }
  private readonly menu: GameMenu
  private readonly friends: FriendsSheet
  private readonly wiki: WikiDrawer
  private readonly play: (id: string, semitones?: number) => void
  private catchUp?: Phaser.Time.TimerEvent
  /** The map is in: a new rested bonus grows in at once instead of waiting for `arrived`. */
  private hasArrived = false
  /** A new rested bonus waits to grow in until the map is in. */
  private growPending = false

  /** Parts of other features on the HUD's layer (the voice chat's microphone, #662). */
  private readonly guests: HudGuest[] = []

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly store: PlayerStore,
    options: FarmHudOptions,
  ) {
    const progress = store.doc.progress
    this.play = (id, semitones) => options.play(id, semitones)
    this.growPending = this.isNewRest(progress.restedXp - this.restShown)
    const fill = this.ringFill()
    const startFill = this.growPending ? { share: fill.share, rested: fill.share } : fill
    this.medal = new LevelMedal(scene, progress.level, startFill, () => this.toggleMenu(options))
    if (!this.growPending) this.restShown = progress.restedXp
    this.menu = new GameMenu(
      scene,
      () => ({ medalX: this.medal.centre().x, left: this.margin, top: this.bottom + MENU.belowHud }),
      () => {
        const { level, xp } = this.store.doc.progress
        return {
          name: options.playerName(),
          farm: this.store.doc.farm.name,
          xp,
          span: levelSpan(level),
          reputation: reputationOf(this.store.doc, this.store.now()),
        }
      },
      (id, semitones) => options.play(id, semitones),
      (open) => this.medal.setRaised(open),
      () => this.openFriends(),
      () => this.openWiki(),
      () => this.store.doc,
      () => this.store.now(),
    )
    this.wiki = new WikiDrawer(
      scene,
      () => this.bottom,
      (id) => options.play(id),
    )
    this.theftTag = new TheftTag(scene, () => this.toggleThefts(options))
    this.theftPanel = new TheftPanel(
      scene,
      () => ({
        iconX: this.theftTag.iconX,
        left: this.margin,
        top: this.bottom + WEATHER_PANEL.belowHud,
      }),
      (id) => options.play(id),
      (open) => this.theftTag.setRaised(open),
    )
    const book = FriendBook.of(scene.game)
    this.friends = new FriendsSheet(
      scene,
      book,
      (id) => options.play(id),
      () => this.menu.slideBack(),
      () => this.medal.setRaised(false),
      (name) => options.gift(name),
      () => giftsLeft(store.doc, store.now()),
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
    this.clock = new DayClock(scene, () => this.toggleWeather(options))
    this.weather = new WeatherPanel(
      scene,
      () => ({
        clockX: this.clock.centre().x,
        right: this.scene.scale.width - this.margin,
        top: this.bottom + WEATHER_PANEL.belowHud,
      }),
      () => ({
        have: farmInstruments(this.store.doc),
        sky: this.skyShown.reading,
        gauges: this.skyShown.gauges,
        now: this.store.now(),
      }),
      (id) => options.play(id),
      (open) => this.clock.setRaised(open),
    )
    store.watch(
      (doc) => reputationOf(doc, store.now()),
      () => this.menu.refresh(),
    )
    store.watch(shownReis, (reis, before) => {
      if (this.held) {
        this.held.change = { reis, before: this.held.change?.before ?? before }
        return
      }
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
    store.watch(
      (doc) => doc.progress.restedXp,
      (rested) => (this.isNewRest(rested - this.restShown) ? this.growRest() : this.ringLater()),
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
      this.clock.owns(gameObject) ||
      this.weather.owns(gameObject) ||
      this.energy.owns(gameObject) ||
      this.theftTag.owns(gameObject) ||
      this.theftPanel.owns(gameObject) ||
      this.menu.owns(gameObject) ||
      this.friends.owns(gameObject) ||
      this.guests.some((guest) => guest.owns(gameObject))
    )
  }

  /** Taps on this part count as taps on the HUD, never on the ground. */
  host(guest: HudGuest): void {
    this.guests.push(guest)
  }

  /** The menu, the friends sheet or the wiki in its place, or the weather panel is open. */
  get isMenuOpen(): boolean {
    return this.menu.isOpen || this.friends.isOpen || this.wiki.isOpen || this.weather.isOpen || this.theftPanel.isOpen
  }

  closeMenu(): void {
    this.menu.close()
    this.friends.close()
    this.wiki.close()
    this.weather.close()
    this.theftPanel.close()
  }

  /** The weather panel (scripted checks read it). */
  get weatherPanel(): WeatherPanel {
    return this.weather
  }

  /**
   * Scripted checks tap the medal and the menu's Amigos row to open the friends sheet, the Wiki row to open the wiki.
   * Null while the piece is not there to tap (a sheet still moving).
   */
  menuPoint(which: 'medal' | 'friendsRow' | 'wikiRow' | 'clock'): { x: number; y: number } | null {
    if (which === 'clock') return this.clock.centre()
    if (which === 'wikiRow') return this.menu.wikiRowCentre()
    return which === 'medal' ? this.medal.centre() : this.menu.friendsRowCentre()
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

  /** A try past a theft limit jolts the thief disc. */
  refuseTheft(): void {
    this.theftTag.refuse()
  }

  /** The day's theft counts for the farm on screen (#651); null hides the thief disc. */
  setThefts(counts: TheftCounts | null): void {
    if (counts) this.theftPanel.set(counts)
    else this.theftPanel.close()
    this.theftTag.set(counts)
  }

  /**
   * Away from every farm the thief disc is news from home: it shows only once somebody took from the player's farm
   * today, and pops in as it happens.
   */
  updateTheftNews(now: number): void {
    const counts = theftCounts(this.store.doc, now, null)
    this.setThefts(counts?.suffered ? counts : null)
  }

  /** The next rise of the réis rolls over this (coins already on their way); a plain rise rolls at once. */
  rollNextRiseOver(timing: CountTiming): void {
    this.coinTiming = timing
  }

  /** Local receipt demo only. Restore the real counter after the coins land, without writing to the store. */
  previewPayment(reis: number): void {
    if (!import.meta.env.DEV) return
    const before = this.store.doc.wallet.reis - unreadPayoutReis(this.store.doc)
    this.coins.show(before + reis, before, this.coinTiming)
    this.coinTiming = undefined
    this.scene.time.delayedCall(3500, () => {
      const current = this.store.doc.wallet.reis - unreadPayoutReis(this.store.doc)
      if (current === before) this.coins.show(before, before + reis)
    })
  }

  /**
   * Every réis that comes in or goes out says so here (Lucas 2026-12-24): the signed amount under the balance, as in
   * the shops. Income calls it as its first coin lands. A newer change takes the place of one still showing.
   */
  showChange(delta: number): void {
    this.clearChange?.()
    this.clearChange = showBalanceChange(this.scene, delta, this.coinCentre().x)
  }

  /** The réis on show wait for `releaseBalance`: a payment whose coins leave a moment after the doc paid. */
  holdBalance(): void {
    this.held = {}
  }

  releaseBalance(): void {
    const change = this.held?.change
    this.held = undefined
    if (change && change.reis !== change.before) this.coins.show(change.reis, change.before)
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
    this.weather.close()
    this.theftPanel.close()
    this.menu.toggle()
  }

  /** A tap on the thief tag opens its panel (#651), closing the others first. */
  private toggleThefts(options: FarmHudOptions): void {
    if (!this.theftPanel.isOpen) {
      options.onMenuOpen()
      this.closeMenu()
    }
    this.theftPanel.toggle()
  }

  /** A tap on the clock opens the weather panel (#306), closing the menu or the friends sheet first. */
  private toggleWeather(options: FarmHudOptions): void {
    if (!this.weather.isOpen) {
      options.onMenuOpen()
      this.menu.close()
      this.friends.close()
      this.theftPanel.close()
    }
    this.weather.toggle()
  }

  /** The Amigos row: the menu slides away to the left and the friends sheet slides in from the right. */
  private openFriends(): void {
    this.menu.slideAway()
    this.friends.open(this.menu.placeNow())
  }

  /** The Wiki row: the menu slides out and the wiki's drawer rises over everything. Closing it is back in the game. */
  private openWiki(): void {
    this.menu.slideAway()
    this.medal.setRaised(false)
    this.wiki.open()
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

  /** Hides the sun/moon clock where there is no day and night (the mine, #180). */
  hideClock(): void {
    this.clock.setVisible(false)
  }

  /** The minute of the Brasília day the world's light shows (the clock's sun or moon), and the sky over it (#306). */
  updateClock(minuteOfDay: number, sky?: HudSky): void {
    this.clock.update(minuteOfDay)
    const reading = sky?.reading
    const gauges = sky?.gauges
    if (reading === this.skyShown.reading && gauges === this.skyShown.gauges) return
    this.skyShown = { reading, gauges }
    this.clock.showSky(reading ? weatherKindOf(reading) : 'limpo')
    if (this.weather.isOpen) this.weather.refresh()
  }

  /** The clock's icon id: 'sol', 'lua' or a weather icon (scripted checks). */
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
    this.medal.show(this.store.doc.progress.level, this.ringFill())
    this.restShown = this.store.doc.progress.restedXp
  }

  /** The map is in (its loader has left): a new rested bonus waiting for it grows in now. */
  arrived(): void {
    this.hasArrived = true
    this.scene.events.emit(HUD_ARRIVED)
    if (this.growPending) this.growRest()
  }

  /** A new rested bonus: the lime grows from the gold's end with the XP sound pitched up (once the map is in). */
  private growRest(): void {
    if (!this.hasArrived) {
      this.growPending = true
      return
    }
    this.growPending = false
    this.medal.growRested(this.ringFill().rested)
    this.play(SOUND.xpIn, RESTED_RING.growSemitones)
    this.restShown = this.store.doc.progress.restedXp
  }

  /** A rise of the rested pool big enough to grow in (RESTED_RING.growFromShare of the level). */
  private isNewRest(rise: number): boolean {
    return rise >= RESTED_RING.growFromShare * levelSpan(this.store.doc.progress.level)
  }

  private ringFill(): RingFill {
    const progress = this.store.doc.progress
    return { share: levelShare(progress), rested: restedReach(progress) }
  }

  /** The rested pool the ring last showed, kept by the game so a trip to the village and back does not grow it again. */
  private get restShown(): number {
    return (this.scene.game.registry.get(RESTED_RING.shownKey) as number | undefined) ?? 0
  }

  private set restShown(rested: number) {
    this.scene.game.registry.set(RESTED_RING.shownKey, rested)
  }

  private get margin(): number {
    return isDesktopLayout(this.scene.scale.width) ? DESKTOP_HUD_MARGIN : HUD_MARGIN
  }

  private layout(): void {
    const margin = this.margin
    const ringSize = this.medal.size
    const middleY = margin + ringSize / 2
    this.medal.setCentre(margin + ringSize / 2, middleY)
    this.energy.setTopLeft(margin + ringSize - ENERGY_BAR.overlap, middleY - this.energy.height / 2)
    const right = this.scene.scale.width - margin
    this.coins.setTopRight(right, margin)
    this.clock.setTopRight(right, margin + this.coins.height + CLOCK.gap)
    const barBottom = middleY + this.energy.height / 2
    this.theftTag.setTopLeft(margin + ringSize + THEFT_DISC.gapLeft, barBottom + THEFT_DISC.gapAbove)
  }
}
