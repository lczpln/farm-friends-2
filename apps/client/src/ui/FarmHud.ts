import { FARM_MSG } from '@ff2/shared'
import { sendIfOpen, type SendableRoom } from '../net/sendIfOpen'
import { LuckyLightning } from '../world/LuckyLightning'
import type { ListenableRoom } from '../net/onRoomMessage'
import type { Player } from '../entities/Player'
import { CausoCelebration } from './menu/CausoCelebration'
import { COUNT_DISC, COUNT_LIMIT } from '../constants/countDisc'
import { ICONS_KEY } from '../constants/entry'
import { LUCK_TEXT, LUCKY_ICON } from '../constants/luck'
import { THEFT_ICON, THEFT_TEXT } from '../constants/theft'
import { THIEF_FACE } from '../constants/thiefFace'
import { DESKTOP_HUD_MARGIN, isDesktopLayout } from '../constants/render'
import {
  brazilMinuteOfDay,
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
import { TRADE_FEEL } from '../constants/shop'
import Phaser from 'phaser'
import {
  CLOCK,
  ENERGY_BAR,
  HUD_ARRIVED,
  HUD_BOTTOM,
  HUD_MARGIN,
  MEAL_RING,
  MENU,
  WEATHER_PANEL,
  XP_RING,
} from '../constants/hud'
import { playJarSounds } from '../jar/playJarSounds'
import { FriendBook } from '../state/FriendBook'
import type { PlayerStore } from '../state/PlayerStore'
import { FriendsSheet } from './friends/FriendsSheet'
import { CoinPill } from './hud/CoinPill'
import { ChangeRow } from './kit/changeRow'
import { showBalanceChange } from './kit/ShopExchange'
import type { SkyHour } from './hud/skyIcon'
import { DayClock } from './hud/DayClock'
import { MealTag } from './hud/MealTag'
import { iconFrame } from './icons'
import { CountTag, type CountTagLook } from './hud/CountTag'
import { ensurePixelTexture } from './kit/pixelTexture'
import type { LuckCounts } from './luck/luckCounts'
import { theftCounts, theftSays, theftSheet, type TheftCounts } from './theft/theftCounts'
import { EnergyBar } from './hud/EnergyBar'
import { isDaytime, restedReach, type RingFill } from './hud/hudMath'
import { LevelMedal } from './hud/LevelMedal'
import type { Toast } from './kit/Toast'
import { GameMenu } from './menu/GameMenu'
import { WeatherPanel } from './weather/WeatherPanel'
import { WikiDrawer } from './wiki/WikiDrawer'
import { OnFirstOpen } from './window/OnFirstOpen'
import { Windows } from './window/Windows'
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
  room: (SendableRoom & ListenableRoom) | undefined
  causos?: { player: Player; blocked(): boolean; indoors?(): boolean }
  panelsBlocked?: () => boolean
  /** The player's character name (the menu's card). */
  playerName(): string
  /** Plays a sound by its id, at a pitch in semitones and as loud as given (GameAudio). */
  play(id: string, semitones?: number, gain?: number): void
  /** A window of the HUD is about to open: the scene closes its bubbles. */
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
 * Rested XP (#143) is a lime stretch after the gold. What the porch jar gives (#206) is in the doc as it opens, and in
 * the ring once each of its creatures landed there (`holdRest`).
 *
 * A tap on the medal opens the menu (ui/menu/GameMenu: the player's card and the sound).
 */
export class FarmHud {
  private readonly medal: LevelMedal
  private readonly energy: EnergyBar
  private readonly lightning?: LuckyLightning
  private readonly coins: CoinPill
  private clearChange?: () => void
  private readonly changeRow = new ChangeRow(TRADE_FEEL.rowMs)
  /** While the balance is held: what it was and what it became meanwhile. */
  private held?: { change?: { reis: number; before: number } }
  /** How the next rise of the réis rolls: while paid coins fly in (set just before the pay shows). */
  private coinTiming: CountTiming | undefined
  private readonly clock: DayClock
  private readonly theftTag: CountTag
  /** The good luck powder a visitor threw here today (#359). */
  private readonly luckTag: CountTag
  private readonly mealTag: MealTag
  private readonly windows: Windows
  private readonly weather: OnFirstOpen<WeatherPanel>
  /** The sky's reading and gauges last shown (a new one refreshes an open panel). */
  private skyShown: { reading: SkyReading | undefined; gauges: WeatherGauges | undefined } = {
    reading: undefined,
    gauges: undefined,
  }
  private readonly menu: OnFirstOpen<GameMenu>
  private readonly friends: OnFirstOpen<FriendsSheet>
  private readonly wiki: OnFirstOpen<WikiDrawer>
  private catchUp?: Phaser.Time.TimerEvent
  /** Rested XP the doc has and the ring does not show yet: still flying there. */
  private restOnItsWay = 0
  private energyOnItsWay = 0
  private night: boolean

  /** Parts of other features on the HUD's layer (the voice chat's microphone, #662). */
  private readonly guests: HudGuest[] = []

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly store: PlayerStore,
    options: FarmHudOptions,
  ) {
    this.windows = Windows.of(scene)
    this.night = !isDaytime(brazilMinuteOfDay(store.now()))
    this.medal = new LevelMedal(scene, store.doc.progress.level, this.ringFill(), this.night, {
      press: () => this.toggleMenu(options),
      play: (sounds) => playJarSounds(scene, sounds, (id, semitones, gain) => options.play(id, semitones, gain)),
    })
    const book = FriendBook.of(scene.game)
    const menuAt = () => ({ medalX: this.medal.centre().x, left: this.margin, top: this.bottom + MENU.belowHud })
    this.menu = new OnFirstOpen(() => {
      const menu = new GameMenu(
        scene,
        menuAt,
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
        (id) => {
          if (options.room) sendIfOpen(options.room, FARM_MSG.readCauso, id)
        },
      )
      menu.setFriendRequests(book.waiting)
      return menu
    })
    if (options.causos) {
      const source = options.causos
      const blocked = () => this.windows.isAnyOpen || !!options.panelsBlocked?.() || source.blocked()
      const lightning = new LuckyLightning(scene, source.player, {
        blocked: () => blocked() || !!source.indoors?.(),
        play: options.play,
        energyCentre: () => this.energyCentre(),
        land: () => {
          this.updateEnergy(this.store.now())
          this.energy.showNumber()
          this.pulseEnergy()
        },
      })
      this.lightning = lightning
      if (options.room) lightning.listen(options.room)
      this.host(
        new CausoCelebration(scene, this.store, {
          feet: () => lightning.feet(),
          blocked: () => lightning.busy || blocked(),
          top: () => this.bottom + 8,
          play: options.play,
          open: (id) => {
            this.windows.closeAll()
            options.onMenuOpen()
            this.menu.get().open(id)
          },
        }),
      )
    }
    this.wiki = new OnFirstOpen(
      () =>
        new WikiDrawer(
          scene,
          () => this.bottom,
          (id) => options.play(id),
        ),
    )
    ensurePixelTexture(scene, THIEF_FACE)
    this.theftTag = this.countTag(options, {
      face: THIEF_FACE,
      limits: [COUNT_LIMIT.blocked, COUNT_LIMIT.safe],
      iconId: THEFT_ICON,
      title: THEFT_TEXT.panelTitle,
    })
    this.luckTag = this.countTag(options, {
      face: { key: ICONS_KEY, frame: iconFrame(scene, LUCKY_ICON) },
      limits: [COUNT_LIMIT.done],
      iconId: LUCKY_ICON,
      title: LUCK_TEXT.panelTitle,
    })
    this.mealTag = new MealTag(scene, store, () => this.makeRoom(options), options.play)
    this.friends = new OnFirstOpen(
      () =>
        new FriendsSheet(
          scene,
          book,
          (id) => options.play(id),
          menuAt,
          () => this.menu.get().slideBack(),
          () => this.medal.setRaised(false),
          (name) => options.gift(name),
          () => giftsLeft(store.doc, store.now()),
        ),
    )
    const showRequests = () => {
      this.medal.setRequests(book.waiting)
      this.menu.made?.setFriendRequests(book.waiting)
    }
    showRequests()
    const stopWatching = book.watch(showRequests)
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, stopWatching)
    this.energy = new EnergyBar(scene)
    // Réis Danilo paid count in only once he (or his note) tells the player: the coins fly in then.
    const shownReis = (doc: PlayerDoc) => doc.wallet.reis - unreadPayoutReis(doc)
    this.coins = new CoinPill(scene, shownReis(store.doc))
    this.clock = new DayClock(scene, () => this.toggleWeather(options))
    this.weather = new OnFirstOpen(
      () =>
        new WeatherPanel(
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
        ),
    )
    store.watch(
      (doc) => reputationOf(doc, store.now()),
      () => this.menu.made?.refresh(),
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
      this.clock.owns(gameObject) ||
      this.energy.owns(gameObject) ||
      this.theftTag.owns(gameObject) ||
      this.mealTag.owns(gameObject) ||
      this.luckTag.owns(gameObject) ||
      this.guests.some((guest) => guest.owns(gameObject))
    )
  }

  /** Taps on this part count as taps on the HUD, never on the ground. */
  host(guest: HudGuest): void {
    this.guests.push(guest)
  }

  /** The weather panel (scripted checks read it). */
  get weatherPanel(): WeatherPanel | undefined {
    return this.weather.made
  }

  /**
   * Scripted checks tap the medal and the menu's Amigos row to open the friends sheet, the Wiki row to open the wiki.
   * Null while the piece is not there to tap (a sheet still moving).
   */
  menuPoint(which: 'medal' | 'friendsRow' | 'wikiRow' | 'clock'): { x: number; y: number } | null {
    if (which === 'clock') return this.clock.centre()
    if (which === 'wikiRow') return this.menuWikiRow()
    return which === 'medal' ? this.medal.centre() : this.menuFriendsRow()
  }

  /** The friends sheet (scripted checks and previews read it). */
  get friendsSheet(): FriendsSheet | undefined {
    return this.friends.made
  }

  /** Shows a notice over the friends sheet while it is open (the dim would hide the toast), else on `toast`. */
  notify(toast: Toast, text: string, iconId: string): void {
    if (this.friends.isOpen) this.friends.get().notify(text, iconId)
    else toast.show(text, iconId)
  }

  /** The menu's Amigos row, once the menu is still (scripted checks tap there). */
  menuFriendsRow(): { x: number; y: number } | null {
    return this.menu.made?.friendsRowCentre() ?? null
  }

  private menuWikiRow(): { x: number; y: number } | null {
    return this.menu.made?.wikiRowCentre() ?? null
  }

  /** The menu's speaker, once the menu is still (scripted checks). */
  menuSoundButton(): { x: number; y: number } | null {
    return this.menu.made?.soundButtonCentre() ?? null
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
    if (this.theftTag.set(counts && { says: theftSays(counts), sheet: theftSheet(counts) })) this.placeDiscs()
  }

  /** The day's good luck powder on the friend's farm on screen (#359); null on one's own. */
  setLuck(counts: LuckCounts | null): void {
    if (this.luckTag.set(counts)) this.placeDiscs()
  }

  /** A try past the powder's limit jolts its disc. */
  refuseLuck(): void {
    this.luckTag.refuse()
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
   * the shops. Income calls it as its first coin lands. A newer change takes the place of one still showing; trades
   * in a `row` (the open sheet's) add up in it.
   */
  showChange(delta: number, row?: object): void {
    this.clearChange?.()
    const shown = this.changeRow.add(delta, this.scene.time.now, row)
    this.clearChange = showBalanceChange(this.scene, shown, this.coinCentre().x)
  }

  /** The réis on show wait for `releaseBalance`: a payment whose coins leave a moment after the doc paid. */
  holdBalance(): void {
    this.held = {}
  }

  releaseBalance(): void {
    const change = this.held?.change
    this.held = undefined
    if (change && change.reis !== change.before) this.coins.show(change.reis, change.before, this.coinTiming)
    this.coinTiming = undefined
  }

  /** The coin's centre on the screen (where flying coins land). */
  coinCentre(): { x: number; y: number } {
    return this.coins.coinCentre()
  }

  /** The Nível medal's centre on the screen (where a harvest's XP lands). */
  levelCentre(): { x: number; y: number } {
    return this.medal.centre()
  }

  /** On the Nível ring, where the double XP goes up to now. */
  limeEnd(): { x: number; y: number } {
    return this.medal.limeEnd()
  }

  private toggleMenu(options: FarmHudOptions): void {
    if (options.panelsBlocked?.()) return
    if (this.friends.isOpen) this.friends.get().close()
    else if (this.menu.isOpen) this.menu.get().close()
    else if (this.makeRoom(options)) this.menu.get().open()
  }

  /** A window of the HUD is about to open: whatever else is open goes. False when none may open now. */
  private makeRoom(options: FarmHudOptions): boolean {
    if (options.panelsBlocked?.()) return false
    this.windows.closeAll()
    options.onMenuOpen()
    return true
  }

  /** A count's disc; its panel opens once the others are closed. */
  private countTag(options: FarmHudOptions, look: CountTagLook): CountTag {
    return new CountTag(this.scene, look, {
      panelAt: () => ({ left: this.margin, top: this.bottom + WEATHER_PANEL.belowHud }),
      play: (id) => options.play(id),
      beforeOpen: () => this.makeRoom(options),
    })
  }

  /** A tap on the clock opens the weather panel (#306), or closes it. */
  private toggleWeather(options: FarmHudOptions): void {
    if (options.panelsBlocked?.()) return
    if (this.weather.isOpen) this.weather.get().close()
    else if (this.makeRoom(options)) this.weather.get().open()
  }

  /** The Amigos row: the menu slides away to the left and the friends sheet slides in from the right. */
  private openFriends(): void {
    this.menu.get().slideAway()
    this.friends.get().open()
  }

  /** A gift was sent from the Bolsa: the friends list is there again, where the player left it, with `giftsLeft` units still to give. */
  backToFriends(giftsLeft: number): void {
    this.medal.setRaised(true)
    this.friends.get().comeBack(giftsLeft)
  }

  /** The Wiki row: the menu slides out and the wiki's drawer rises over everything. Closing it is back in the game. */
  private openWiki(): void {
    this.menu.get().slideAway()
    this.medal.setRaised(false)
    this.wiki.get().open()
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
    const wasFed = this.mealTag.isVisible
    this.mealTag.update(now)
    if (wasFed !== this.mealTag.isVisible) this.placeDiscs()
    // Only hold back the flying reward. Spending and regeneration still come from the live document.
    const pending = (this.lightning?.inFlight ?? 0) + this.energyOnItsWay
    this.energy.set(Math.max(0, Math.floor(energyAt(doc.energy, now)) - pending), doc.energy.max)
  }

  /** `energy` of the doc's is not in the bar yet: it flies there from the farmer (a session at the clinic). */
  holdEnergy(energy: number): void {
    this.energyOnItsWay = energy
    this.updateEnergy(this.store.now())
  }

  /** Hides the sun/moon clock where there is no day and night (the mine, #180). */
  hideClock(): void {
    this.clock.setVisible(false)
  }

  /** The hour the world's light shows (the clock's sun, or the moon in its phase), and the sky over it (#306). */
  updateClock(hour: SkyHour, sky?: HudSky): void {
    this.clock.update(hour)
    this.night = !isDaytime(hour.minute)
    this.medal.setNight(this.night)
    const reading = sky?.reading
    const gauges = sky?.gauges
    if (reading === this.skyShown.reading && gauges === this.skyShown.gauges) return
    this.skyShown = { reading, gauges }
    this.clock.showSky(reading ? weatherKindOf(reading) : 'limpo')
    if (this.weather.isOpen) this.weather.get().refresh()
  }

  /** The moon is up. */
  get isNight(): boolean {
    return this.night
  }

  /** The clock's icon id: 'sol', a phase of the moon or a weather icon (scripted checks). */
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
    // The open menu's XP bar hangs from the medal: both tell the same XP.
    this.menu.made?.refresh()
  }

  /** The map is in (its loader has left). */
  arrived(): void {
    this.scene.events.emit(HUD_ARRIVED)
  }

  /**
   * `xp` of the doc's rested bonus is still on its way to the ring, as the jar's creatures fly there (#206). Less than
   * before means some of it landed: the lime grows by that much over `ms`.
   */
  holdRest(xp: number, ms?: number): void {
    const landed = xp < this.restOnItsWay
    this.restOnItsWay = xp
    if (landed) this.medal.growRested(this.ringFill().rested, ms)
  }

  private ringFill(): RingFill {
    const { level, xp, restedXp } = this.store.doc.progress
    const landed = Math.max(0, restedXp - this.restOnItsWay)
    return { share: levelShare({ level, xp }), rested: restedReach({ level, xp, restedXp: landed }) }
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
    this.placeDiscs()
  }

  /** The discs under the energy bar, side by side from the medal on: the day's counts, then the last meal. */
  private placeDiscs(): void {
    const { size, gapLeft, gapBetween, gapAbove } = COUNT_DISC
    const top = this.margin + (this.medal.size + this.energy.height) / 2 + gapAbove
    let left = this.margin + this.medal.size + gapLeft
    const counts = [this.theftTag, this.luckTag].filter((tag) => tag.isVisible)
    counts.forEach((tag, i) => {
      tag.setTopLeft(left, top)
      tag.setNeighbour(i < counts.length - 1 || this.mealTag.isVisible)
      left += size + gapBetween
    })
    const isFirst = counts.length === 0
    this.mealTag.place(left + (isFirst ? size : MEAL_RING.size) / 2, top + size / 2, !isFirst)
  }
}
