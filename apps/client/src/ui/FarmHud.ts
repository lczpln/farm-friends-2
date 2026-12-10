import { energyAt, levelShare } from '@ff2/shared'
import Phaser from 'phaser'
import { CLOCK, ENERGY_BAR, HUD_BOTTOM, HUD_MARGIN, XP_RING } from '../constants/hud'
import type { PlayerStore } from '../state/PlayerStore'
import { CoinPill } from './hud/CoinPill'
import { DayClock } from './hud/DayClock'
import { EnergyBar } from './hud/EnergyBar'
import { LevelMedal } from './hud/LevelMedal'

/**
 * The farm's HUD (critique 04): at the top left the Nível medal, its gold ring filling with the level's XP, and the
 * energy bar in segments; at the top right the réis on their pill and the sun/moon clock. Every number that changes
 * has a place it goes to: XP flies into the ring, coins into the pill, energy spent swells the bar's lightning.
 *
 * The ring follows the XP the farmer has once it lands: the predicted harvest adds XP at once, but the ring waits for
 * the server's "+XP" to fly into it (`pulseLevel`), or catches up on its own after `XP_RING.catchUpMs`.
 */
export class FarmHud {
  private readonly medal: LevelMedal
  private readonly energy: EnergyBar
  private readonly coins: CoinPill
  private readonly clock: DayClock
  private catchUp?: Phaser.Time.TimerEvent

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly store: PlayerStore,
  ) {
    const progress = store.doc.progress
    this.medal = new LevelMedal(scene, progress.level, levelShare(progress))
    this.energy = new EnergyBar(scene)
    this.coins = new CoinPill(scene, store.doc.wallet.reis)
    this.clock = new DayClock(scene)
    store.watch(
      (doc) => doc.wallet.reis,
      (reis, before) => this.coins.show(reis, before),
    )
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
    return this.medal.owns(gameObject) || this.energy.owns(gameObject)
  }

  /** The bottom of the HUD on the screen: what floats over the world keeps below it. */
  get bottom(): number {
    return Math.max(HUD_BOTTOM, this.clock.bottom)
  }

  /** The coin's centre on the screen (where flying coins land). */
  coinCentre(): { x: number; y: number } {
    return this.coins.coinCentre()
  }

  /** The Nível medal's centre on the screen (where a harvest's XP lands). */
  levelCentre(): { x: number; y: number } {
    return this.medal.centre()
  }

  /** XP landed in the ring: the medal swells and the ring fills to the XP the farmer has now. */
  pulseLevel(): void {
    this.medal.pulse()
    this.showRing()
  }

  /** Energy was spent: the bar's lightning swells. */
  pulseEnergy(): void {
    this.energy.pulse()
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
