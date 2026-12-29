import {
  BITE_WINDOW_MS,
  CAST_ENERGY,
  checkCast,
  decorationById,
  ESCAPE,
  fishItemId,
  rodRank,
  FARM_COMMAND,
  FARM_REFUSAL,
  FIGHT_STATE,
  isDecorationId,
  isTiedToGate,
  needsFishingLesson,
  fishOf,
  fishingSpotOf,
  rodOfDoc,
  RhythmFight,
  RING_TARGET,
  spotLockedUntil,
  TAP_RESULT,
  tileToWorld,
  vec2,
  type Biome,
  type CastLine,
  type CatchResult,
  type CommandOutcome,
  type FarmCommand,
  type PlayerCommand,
  type Vec2,
} from '@ff2/shared'
import type Phaser from 'phaser'
import { SOUND, STAR_TICK_STEPS } from '../constants/audio'
import type { XpTally } from '../farm/XpTally'
import { decorationName } from '../constants/decoration'
import { BITE_CUE, FISHING_TEXT, REEL_RETRIES, REEL_RETRY_MS, ROD } from '../constants/fishing'
import type { FarmSession } from '../farm/FarmSession'
import { buzz } from '../ui/kit/feel'
import type { ScreenPoint } from '../ui/kit/FlyingIcons'
import type { Toast } from '../ui/kit/Toast'
import type { FishingLesson } from './FishingLesson'
import { FishingView, type ToScreen } from './FishingView'
import type { WaterFloat } from '../world/water/waterRings'

/** Where fishing is at: nothing, waiting for the server's bite, the bobber floating, biting, fighting, reeling in. */
export const FISHING_STATE = {
  idle: 'idle',
  intro: 'intro',
  casting: 'casting',
  waiting: 'waiting',
  bite: 'bite',
  fighting: 'fighting',
  reeling: 'reeling',
} as const
export type FishingState = (typeof FISHING_STATE)[keyof typeof FISHING_STATE]

/** What fishing tells the scene (sounds and motion live there). */
export interface FishingHooks {
  /** A player may have opened a panel while walking to the shore. */
  closePanels: () => void
  lesson?: FishingLesson
  /** Only a server-confirmed cast spent energy. */
  spent: (energy: number, at: ScreenPoint) => void
  /** The fish is on the hook: the others on the map see him haul. */
  hooked: () => void
  /** The fish got away or finished its pop into the bag. */
  rodReady: () => void
  /** A landed fish flies on into the bag from where it popped up (screen px). */
  landed: (itemId: string, from: ScreenPoint) => void
  /** A sound by id. */
  play: (soundId: string, semitones?: number) => void
  /** A world point on the screen. */
  toScreen: ToScreen
  /** A cast was refused for lack of energy (#293). */
  noEnergy: () => void
  /** A cast was refused: no free slot in the Bolsa for a fish (#410). */
  bagFull: () => void
  /** Summed Nível XP of a cast and its catch (#404). */
  xp: XpTally
  /** The farmer with the rod (#420): poses for each moment of fishing, and the rod's tip the line hangs from. */
  angler: Angler
}

/** The farmer holding the rod, as fishing moves them. */
export interface Angler {
  /** Fishing moved on to `state`: the farmer casts, holds, hauls or puts the rod away. */
  pose: (state: FishingState) => void
  /** The rod's tip in world px on the frame on show, or undefined while the sheet has none (the line then leaves the hand). */
  rodTip: () => { x: number; y: number } | undefined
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
  private strained = false
  private hookMs = 0
  /** Scene time of the hook: the fight's zero. */
  private hookedAt = 0
  private readonly taps: number[] = []
  private retries = 0
  private castSeq: number | undefined
  private reelSeq: number | undefined
  private retrying: PlayerCommand | undefined
  private showingCatch = false
  private teaching = false
  /** Scene time of the cast: the line shows once the rod throws it (ROD.lineAfterMs). */
  private castAt = 0
  private readonly bobberWorld = vec2()
  /** The reel's answer came (its Nível XP is in hooks.xp) and the caught fish has left the screen, for the "+XP". */
  private reelAnswered = false
  private catchShown = false
  /** Where the caught fish was before it flew into the bag (screen px), where its "+XP" rises; the bobber if none. */
  private xpFrom: ScreenPoint | undefined

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly session: FarmSession,
    private readonly toast: Toast,
    private readonly hooks: FishingHooks,
  ) {
    this.view = new FishingView(scene, hooks.toScreen)
    session.on('answered', (command, outcome, seq) => this.onAnswered(command, outcome, seq))
    session.on('refused', (refusal, command, seq) => this.onRefused(refusal, command, seq))
    session.on('resynced', (answeredSeq) => {
      // A snapshot cannot tell whether the outstanding cast succeeded or left an earlier line in the water.
      if (this.castSeq !== undefined && this.castSeq <= answeredSeq) this.stop()
      if (this.reelSeq !== undefined && this.reelSeq <= answeredSeq) this.reelSeq = undefined
    })
  }

  get lesson(): FishingLesson | undefined {
    return this.hooks.lesson
  }

  /** Fishing holds the farmer and takes every tap. */
  get active(): boolean {
    return this.state !== FISHING_STATE.idle
  }

  /** Inputs during the catch animation still belong to fishing, even after the rhythm game stops. */
  get ownsTap(): boolean {
    return this.active || this.showingCatch || this.reelSeq !== undefined
  }

  /** A HUD press never doubles as an early reel or a rhythm tap. */
  pointerDown(pointer: Phaser.Input.Pointer, over: Phaser.GameObjects.GameObject[], onUi: boolean): void {
    if (!this.lesson?.takesTap(pointer, over) && !onUi) this.tap()
  }

  /** The float on the water, for the water to rest and ring round it. */
  get float(): WaterFloat | undefined {
    return this.view.float
  }

  /** The name and size under a landed fish while it shows (scripted checks). */
  get feedback() {
    return this.view.feedback
  }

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
    if (this.ownsTap) return false
    const { store, ground, biome } = this.session
    if (this.lesson && needsFishingLesson(store.doc)) {
      // Check availability without sending a command. Only an accepted cast records the lesson server-side.
      const refusal = checkCast({
        doc: store.doc,
        ground,
        waterBiome: biome as Biome,
        spot: this.session.fishingSpot,
        now: this.serverNow(),
      })
      if (refusal) {
        this.tellRefusal(refusal)
        return false
      }
      this.enter(FISHING_STATE.intro)
      this.lesson.introduce(() => {
        if (this.state !== FISHING_STATE.intro) return
        if (!this.throwLine(farmer, bobber, true)) {
          this.stop()
          this.hooks.play(SOUND.denied)
        }
      })
      return true
    }
    return this.throwLine(farmer, bobber, false)
  }

  private throwLine(farmer: Vec2, bobber: Vec2, teaching: boolean): boolean {
    const outcome = this.session.run({ type: FARM_COMMAND.cast, float: { x: bobber.x, y: bobber.y } })
    if (outcome.refusal) {
      this.tellRefusal(outcome.refusal)
      return false
    }
    this.retries = 0
    this.retrying = undefined
    this.reelAnswered = false
    this.catchShown = false
    this.xpFrom = undefined
    this.castSeq = outcome.seq
    // A quick second cast should not carry the previous escape notice over the new line.
    if (Object.values(FISHING_TEXT.escaped).some((text) => text === this.toast.shownText)) this.toast.hide()
    const farmerWorld = tileToWorld(farmer.x, farmer.y, vec2())
    tileToWorld(bobber.x, bobber.y, this.bobberWorld)
    this.view.placeLine(farmerWorld.x, farmerWorld.y, this.bobberWorld.x, this.bobberWorld.y)
    this.castAt = this.scene.time.now
    this.teaching = teaching
    if (this.teaching) this.lesson?.show('wait')
    this.enter(FISHING_STATE.casting)
    this.hooks.play(SOUND.drawWater)
    return true
  }

  /** A tap (pointer down, or the action key): early, a hook, or a beat of the fight. */
  tap(): void {
    const now = this.scene.time.now
    switch (this.state) {
      case FISHING_STATE.intro:
        this.lesson?.advance()
        return
      case FISHING_STATE.casting:
      case FISHING_STATE.waiting:
      case FISHING_STATE.bite: {
        if (!this.line) return this.stop()
        // Input may precede the frame that shows or clears the bite cue.
        const sinceBite = this.serverNow() - this.line.biteAt
        if (sinceBite < 0) this.reel(Math.floor(sinceBite))
        else if (sinceBite > BITE_WINDOW_MS) this.reel(Math.ceil(sinceBite))
        else this.hook(now, Math.round(sinceBite))
        return
      }
      case FISHING_STATE.fighting: {
        const t = Math.round(now - this.hookedAt)
        const result = this.fight!.tap(t)
        if (result === TAP_RESULT.ignored) return
        this.taps.push(t)
        this.view.showTap(result, this.fight!.beat)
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
    if (!this.active || this.state === FISHING_STATE.intro) return
    if (paused) {
      if (this.state === FISHING_STATE.fighting) this.hookedAt += deltaMs
      return
    }
    const now = this.scene.time.now
    const line = this.line
    if (line && (this.state === FISHING_STATE.waiting || this.state === FISHING_STATE.bite)) {
      const sinceBite = this.serverNow() - line.biteAt
      if (this.teaching) {
        // Reserve the last third for the strike cue, before the brief bite window.
        const cueMs = (line.biteAt - line.castAt) / 3
        if (sinceBite >= -cueMs) this.lesson?.show('strike')
      }
      if (this.state === FISHING_STATE.waiting && sinceBite >= 0) this.bite()
      if (this.state === FISHING_STATE.bite && sinceBite > BITE_WINDOW_MS) this.reel(Math.ceil(sinceBite))
    }
    // The fish left just now and the line came out with it: drawn again here, it would stay on the water for good.
    if (!this.active) return
    const biting = this.state === FISHING_STATE.bite
    const biteAge = biting && line ? this.serverNow() - line.biteAt : null
    const tip = this.hooks.angler.rodTip()
    if (tip) this.view.moveHand(tip.x, tip.y)
    if (this.state === FISHING_STATE.casting && now - this.castAt < ROD.lineAfterMs) this.view.clearLine()
    else {
      const fighting = this.state === FISHING_STATE.fighting
      const strainAge = fighting && this.strained ? now - this.hookedAt - this.fight!.beat.startMs : undefined
      this.view.drawLine(now, biting || fighting ? 1 : 0, biteAge, strainAge)
    }
    if (this.state === FISHING_STATE.fighting) {
      this.fight!.advanceTo(now - this.hookedAt)
      this.view.drawFight(this.fight!, now - this.hookedAt, deltaMs)
      this.afterFightStep()
    }
  }

  private enter(state: FishingState): void {
    if (state === this.state) return
    if (this.state === FISHING_STATE.idle) this.hooks.closePanels()
    this.state = state
    this.hooks.angler.pose(state)
  }

  private serverNow(): number {
    return this.session.store.now()
  }

  private bite(): void {
    this.enter(FISHING_STATE.bite)
    this.view.showBiteMark(true)
    this.hooks.play(SOUND.bubbles)
    buzz(BITE_CUE.buzzMs)
  }

  private hook(now: number, hookMs: number): void {
    const line = this.line!
    const fish = fishOf(line.fishId)
    if (!fish) return
    this.hookMs = hookMs
    this.hookedAt = now
    this.taps.length = 0
    const rod = rodOfDoc(this.session.store.doc)
    this.strained = rodRank(fish.rod) > rodRank(rod.id)
    this.fight = new RhythmFight(fish, line.seed, rod)
    if (this.teaching) this.lesson?.show('fight')
    this.enter(FISHING_STATE.fighting)
    this.hooks.hooked()
    this.view.showBiteMark(false)
    this.view.showFight(true)
  }

  private afterFightStep(): void {
    if (this.fight && this.fight.state !== FIGHT_STATE.fighting) this.reel(this.hookMs)
  }

  /** Sends how the bite was played; the session's prediction already knows the result (the server confirms it). */
  private reel(hookMs: number): void {
    this.enter(FISHING_STATE.reeling)
    this.view.showBiteMark(false)
    this.view.showFight(false)
    const taps = [...this.taps]
    const outcome = this.session.run({ type: FARM_COMMAND.reel, hookMs, taps })
    this.reelSeq = outcome.seq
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
    const fish = fishOf(result.fishId)
    if (!result.landed) {
      if (fish && result.escape === ESCAPE.fought) {
        this.showingCatch = true
        this.view.leap(
          fishItemId(fish),
          FISHING_TEXT.gotAway(fish.article, fish.name),
          () => this.hooks.play(SOUND.bobberSplash),
          () => this.caughtShown(undefined),
        )
        return
      }
      this.toast.show(FISHING_TEXT.escaped[result.escape ?? 'gone'])
      this.hooks.play(SOUND.denied)
      this.caughtShown(undefined)
      return
    }
    const name = fish?.name ?? result.fishId
    this.showingCatch = true
    this.view.popCatch(
      result.itemId!,
      FISHING_TEXT.caught(name, result.sizeCm ?? 0),
      (from) => {
        this.hooks.landed(result.itemId!, from)
        if (result.prize) this.showPrize(result.prize, from)
        else this.caughtShown(from)
      },
      result.quality ?? 0,
      (i) => this.hooks.play(SOUND.confirm, STAR_TICK_STEPS[i] ?? 0),
    )
    // The bonus is its own notice under the top bar; the name and size stay with the fish.
    const bonus = result.perfect ? FISHING_TEXT.perfectCatch : result.firstCatch ? FISHING_TEXT.firstCatch : null
    if (bonus) this.toast.show(bonus, result.itemId)
  }

  /** What came with the fish (`CATCH_PRIZES`) comes out of the water after it, on its own. */
  private showPrize(itemId: string, fishFrom: ScreenPoint): void {
    const name = isDecorationId(itemId) ? decorationName(decorationById(itemId)) : itemId
    this.hooks.play(SOUND.confirm, STAR_TICK_STEPS.at(-1))
    this.view.popCatch(
      itemId,
      FISHING_TEXT.prize(name),
      (from) => {
        this.hooks.landed(itemId, from)
        this.caughtShown(fishFrom)
      },
      0,
      () => undefined,
    )
    if (isDecorationId(itemId) && isTiedToGate(itemId)) this.toast.show(FISHING_TEXT.gatePrize, itemId)
  }

  private onAnswered(command: FarmCommand, outcome: CommandOutcome, seq: number): void {
    if (command.type === FARM_COMMAND.reel) {
      if (seq !== this.reelSeq) return
      this.reelSeq = undefined
      // The cast's and the catch's Nível XP rise together once the server answered and the fish left for the bag (#404).
      this.hooks.xp.add(outcome.xpGain)
      this.reelAnswered = true
      this.showXp()
      return
    }
    if (command.type !== FARM_COMMAND.cast || !outcome.cast) return
    this.hooks.spent(CAST_ENERGY, this.hooks.toScreen(this.bobberWorld))
    if (this.hooks.xp.add(outcome.xpGain)) this.hooks.xp.flush(this.hooks.toScreen(this.bobberWorld))
    if (seq !== this.castSeq) return
    this.castSeq = undefined
    this.line = outcome.cast
    this.enter(FISHING_STATE.waiting)
  }

  private onRefused(refusal: string, command: PlayerCommand | undefined, seq: number): void {
    if (command?.type === FARM_COMMAND.cast && seq === this.castSeq) {
      this.tellRefusal(refusal)
      this.stop()
      return
    }
    if (command?.type !== FARM_COMMAND.reel || seq !== this.reelSeq) return
    this.reelSeq = undefined
    if (refusal !== FARM_REFUSAL.tooSoon || this.retries >= REEL_RETRIES) return
    // A new cast during the delay supersedes this play. A retry gets its own sequence.
    this.retries += 1
    this.retrying = command
    this.scene.time.delayedCall(REEL_RETRY_MS, () => {
      if (this.retrying !== command) return
      this.retrying = undefined
      this.reelSeq = this.session.run(command).seq
    })
  }

  private tellRefusal(refusal: string): void {
    if (refusal === FARM_REFUSAL.noEnergy) this.hooks.noEnergy()
    else if (refusal === FARM_REFUSAL.bagFull) this.hooks.bagFull()
    else this.toast.show(this.refusalText(refusal))
  }

  /** The catch's show is over (the fish flew from `from` into the bag, or got away): its "+XP" may rise. */
  private caughtShown(from: ScreenPoint | undefined): void {
    this.showingCatch = false
    this.hooks.rodReady()
    this.catchShown = true
    this.xpFrom = from
    this.showXp()
  }

  private showXp(): void {
    if (!this.reelAnswered || !this.catchShown) return
    this.hooks.xp.flush(this.xpFrom ?? this.hooks.toScreen(this.bobberWorld))
    this.reelAnswered = false
    this.catchShown = false
    this.xpFrom = undefined
  }

  /**
   * The Nível this farm's water opens at for the player (a friend's, visiting: #405), or null when it is open (#404) or
   * the farm has none.
   */
  lockedUntil(): number | null {
    const doc = this.session.store.doc
    const spot = fishingSpotOf({ doc, waterBiome: this.session.biome as Biome, spot: this.session.fishingSpot })
    return spot ? spotLockedUntil(doc, spot) : null
  }

  /** A greyed Pescar bubble was tapped: it says the Nível the water opens at (the bubble shakes, the sound is the scene's). */
  refuseLocked(): void {
    const level = this.lockedUntil()
    if (level !== null) this.toast.show(FISHING_TEXT.locked(level))
  }

  private refusalText(refusal: string): string {
    const level = this.lockedUntil()
    if (refusal === FARM_REFUSAL.spotLocked && level !== null) return FISHING_TEXT.locked(level)
    return FISHING_TEXT.refused[refusal] ?? FISHING_TEXT.escaped.gone
  }

  private stop(): void {
    this.lesson?.close()
    this.teaching = false
    this.enter(FISHING_STATE.idle)
    this.castSeq = undefined
    this.line = undefined
    this.fight = undefined
    this.view.hide()
  }
}
