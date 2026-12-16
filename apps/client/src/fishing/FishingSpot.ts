import {
  biteWindowMs,
  FARM_COMMAND,
  FARM_REFUSAL,
  FIGHT_STATE,
  fishOf,
  rodOfDoc,
  RhythmFight,
  RING_TARGET,
  TAP_RESULT,
  tileToWorld,
  vec2,
  type CastLine,
  type CatchResult,
  type CommandOutcome,
  type FarmCommand,
  type Vec2,
} from '@ff2/shared'
import type Phaser from 'phaser'
import { SOUND } from '../constants/audio'
import { BITE_CUE, FISHING_TEXT, REEL_RETRIES, REEL_RETRY_MS } from '../constants/fishing'
import type { FarmSession } from '../farm/FarmSession'
import { buzz } from '../ui/kit/feel'
import type { ScreenPoint } from '../ui/kit/FlyingIcons'
import type { Toast } from '../ui/kit/Toast'
import { FishingView, type ToScreen } from './FishingView'

/** Where fishing is at: nothing, waiting for the server's bite, the bobber floating, biting, fighting, reeling in. */
export const FISHING_STATE = {
  idle: 'idle',
  casting: 'casting',
  waiting: 'waiting',
  bite: 'bite',
  fighting: 'fighting',
  reeling: 'reeling',
} as const
export type FishingState = (typeof FISHING_STATE)[keyof typeof FISHING_STATE]

/** A tap's trailing pointer-up this soon after fishing ended is not a tap on the farm. */
const AFTER_FISHING_QUIET_MS = 300

/** What fishing tells the scene (sounds and motion live there). */
export interface FishingHooks {
  /** A landed fish flies on into the bag from where it popped up (screen px). */
  landed: (result: CatchResult, from: ScreenPoint) => void
  /** A sound by id. */
  play: (soundId: string) => void
  /** A world point on the screen. */
  toScreen: ToScreen
  /** A cast was refused for lack of energy (#293). */
  noEnergy: () => void
}

/**
 * Fishing at the farm's water (M6). The server decides: `cast` rolls the bite (when, which fish, the fight's seed);
 * the farmer hooks with a tap after the bobber sinks and plays the rhythm fight from that seed; `reel` sends when they
 * hooked and every tap, and the server replays the fight. The fight runs on the scene's own clock (smooth taps); the
 * bite on the server's (GameClock).
 */
export class FishingSpot {
  state: FishingState = FISHING_STATE.idle
  private readonly view: FishingView
  private line: CastLine | undefined
  private fight: RhythmFight | undefined
  private hookMs = 0
  /** Scene time of the hook: the fight's zero. */
  private hookedAt = 0
  private readonly taps: number[] = []
  private retries = 0
  /** The last reel sent, to send again if the server found it early. */
  private lastReel: { hookMs: number; taps: number[] } | undefined
  private endedAt = Number.NEGATIVE_INFINITY
  private readonly bobberWorld = vec2()

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly session: FarmSession,
    private readonly toast: Toast,
    private readonly hooks: FishingHooks,
  ) {
    this.view = new FishingView(scene, hooks.toScreen)
    session.on('answered', (command, outcome) => this.onAnswered(command, outcome))
    session.on('refused', (refusal) => this.onRefused(refusal))
  }

  /** Fishing holds the farmer and takes every tap. */
  get active(): boolean {
    return this.state !== FISHING_STATE.idle
  }

  /** Whether a tap at scene time `now` belongs to fishing (now, or the pointer-up of its last tap). */
  ownsTap(now: number): boolean {
    return this.active || now - this.endedAt < AFTER_FISHING_QUIET_MS
  }

  /** The name and size under a landed fish while it shows (scripted checks). */
  get catchText(): string | null {
    return this.view.catchText
  }

  /** Ms until the current ring touches its target circle, or null outside a fight (scripted checks). */
  msToTarget(): number | null {
    if (this.state !== FISHING_STATE.fighting || !this.fight) return null
    const { startMs, gapMs, closeMs } = this.fight.beat
    return startMs + gapMs + (1 - RING_TARGET) * closeMs - (this.scene.time.now - this.hookedAt)
  }

  /** Casts from where the farmer stands (tiles); the bobber lands at `bobber` (tiles). Returns false if refused. */
  cast(farmer: Vec2, bobber: Vec2): boolean {
    if (this.active) return false
    this.retries = 0
    this.lastReel = undefined
    const outcome = this.session.run({ type: FARM_COMMAND.cast })
    if (outcome.refusal) {
      if (outcome.refusal === FARM_REFUSAL.noEnergy) this.hooks.noEnergy()
      else this.toast.show(FISHING_TEXT.refused[outcome.refusal] ?? FISHING_TEXT.escaped.gone)
      return false
    }
    const farmerWorld = tileToWorld(farmer.x, farmer.y, vec2())
    tileToWorld(bobber.x, bobber.y, this.bobberWorld)
    this.view.placeLine(farmerWorld.x, farmerWorld.y, this.bobberWorld.x, this.bobberWorld.y)
    this.view.showLine(true)
    this.state = FISHING_STATE.casting
    return true
  }

  /** A tap (pointer down, or the action key): early, a hook, or a beat of the fight. */
  tap(): void {
    const now = this.scene.time.now
    switch (this.state) {
      case FISHING_STATE.casting:
      case FISHING_STATE.waiting:
        if (this.line) this.reel(Math.round(this.serverNow() - this.line.biteAt))
        else this.stop()
        return
      case FISHING_STATE.bite:
        this.hook(now)
        return
      case FISHING_STATE.fighting: {
        const t = Math.round(now - this.hookedAt)
        const result = this.fight!.tap(t)
        if (result === TAP_RESULT.ignored) return
        this.taps.push(t)
        this.view.showTap(result)
        const scored = result === TAP_RESULT.perfect || result === TAP_RESULT.good
        this.hooks.play(scored ? SOUND.tap : SOUND.denied)
        this.afterFightStep()
        return
      }
      default:
        return
    }
  }

  /** The farmer walked off: the line comes out of the water (the cast's energy is spent, nothing is caught). */
  cancel(): void {
    if (this.state === FISHING_STATE.reeling) return
    this.stop()
  }

  update(deltaMs: number, paused = false): void {
    if (!this.active) return
    if (paused) {
      if (this.state === FISHING_STATE.fighting) this.hookedAt += deltaMs
      return
    }
    const now = this.scene.time.now
    const line = this.line
    if (line && (this.state === FISHING_STATE.waiting || this.state === FISHING_STATE.bite)) {
      const sinceBite = this.serverNow() - line.biteAt
      if (this.state === FISHING_STATE.waiting && sinceBite >= 0) this.bite()
      if (this.state === FISHING_STATE.bite && sinceBite > this.biteWindow()) this.reel(Math.round(sinceBite))
    }
    const biting = this.state === FISHING_STATE.bite
    const biteAge = biting && line ? this.serverNow() - line.biteAt : null
    this.view.drawLine(now, biting || this.state === FISHING_STATE.fighting ? 1 : 0, biteAge)
    if (this.state === FISHING_STATE.fighting) {
      this.fight!.advanceTo(now - this.hookedAt)
      this.view.drawFight(this.fight!, now - this.hookedAt, deltaMs)
      this.afterFightStep()
    }
  }

  private serverNow(): number {
    return this.session.store.now()
  }

  private biteWindow(): number {
    return biteWindowMs(this.session.store.doc.crafts.pesca.level)
  }

  private bite(): void {
    this.state = FISHING_STATE.bite
    this.view.showBiteMark(true)
    this.hooks.play(SOUND.bubbles)
    buzz(BITE_CUE.buzzMs)
  }

  private hook(now: number): void {
    const line = this.line!
    const fish = fishOf(line.fishId)
    if (!fish) return
    this.hookMs = Math.round(this.serverNow() - line.biteAt)
    this.hookedAt = now
    this.taps.length = 0
    this.fight = new RhythmFight(fish, line.seed, rodOfDoc(this.session.store.doc).ring)
    this.state = FISHING_STATE.fighting
    this.view.showBiteMark(false)
    this.view.showFight(true)
  }

  private afterFightStep(): void {
    if (this.fight && this.fight.state !== FIGHT_STATE.fighting) this.reel(this.hookMs)
  }

  /** Sends how the bite was played; the session's prediction already knows the result (the server confirms it). */
  private reel(hookMs: number): void {
    this.state = FISHING_STATE.reeling
    this.view.showBiteMark(false)
    this.view.showFight(false)
    const taps = [...this.taps]
    const outcome = this.session.run({ type: FARM_COMMAND.reel, hookMs, taps })
    if (!outcome.refusal) this.lastReel = { hookMs, taps }
    if (outcome.refusal === FARM_REFUSAL.tooSoon) {
      this.retryReel(hookMs)
      return
    }
    if (outcome.catch) this.showCatch(outcome.catch)
    this.stop()
  }

  /** The device clock ran a little ahead of the server's: ask again a moment later. */
  private retryReel(hookMs: number): void {
    if (this.retries >= REEL_RETRIES) {
      this.stop()
      return
    }
    this.retries += 1
    this.scene.time.delayedCall(REEL_RETRY_MS, () => this.reel(hookMs))
  }

  private showCatch(result: CatchResult): void {
    if (!result.landed) {
      this.toast.show(FISHING_TEXT.escaped[result.escape ?? 'gone'])
      this.hooks.play(SOUND.denied)
      return
    }
    const name = fishOf(result.fishId)?.name ?? result.fishId
    this.view.popCatch(result.itemId!, FISHING_TEXT.caught(name, result.sizeCm ?? 0), (from) =>
      this.hooks.landed(result, from),
    )
    // The bonus is its own notice under the top bar; the name and size stay with the fish.
    const bonus = result.perfect ? FISHING_TEXT.perfectCatch : result.firstCatch ? FISHING_TEXT.firstCatch : null
    if (bonus) this.toast.show(bonus, result.itemId)
  }

  private onAnswered(command: FarmCommand, outcome: CommandOutcome): void {
    if (command.type !== FARM_COMMAND.cast || this.state !== FISHING_STATE.casting || !outcome.cast) return
    this.line = outcome.cast
    this.state = FISHING_STATE.waiting
  }

  private onRefused(refusal: string): void {
    const reel = this.lastReel
    if (refusal === FARM_REFUSAL.tooSoon && reel && this.retries < REEL_RETRIES) {
      // The server's clock was a little behind: the doc went back to the line in the water; send the same play again.
      this.retries += 1
      this.scene.time.delayedCall(REEL_RETRY_MS, () => this.session.run({ type: FARM_COMMAND.reel, ...reel }))
      return
    }
    if (this.state !== FISHING_STATE.casting) return
    if (refusal === FARM_REFUSAL.noEnergy) this.hooks.noEnergy()
    else this.toast.show(FISHING_TEXT.refused[refusal] ?? FISHING_TEXT.escaped.gone)
    this.stop()
  }

  private stop(): void {
    this.state = FISHING_STATE.idle
    this.line = undefined
    this.fight = undefined
    this.endedAt = this.scene.time.now
    this.view.hide()
  }
}
