import { BAG_FULL_NOTE, CAN_FEEL, COIN_ICON, FEEL, STAR_REVEAL, XP_LABEL } from '../constants/ui'
import { SOUND, STAR_TICK_STEPS } from '../constants/audio'
import { TOOL_CHIP } from '../constants/hud'
import type { GameAudio } from '../audio/GameAudio'
import type { BonusBringer } from '../jar/BonusBringer'
import type { FeedbackEvents, GameFeedback } from '../state/GameFeedback'
import type { BagPanel } from '../ui/BagPanel'
import type { BagFullNote } from '../ui/BagFullNote'
import type { PaperNote } from '../ui/kit/PaperNote'
import type { FarmHud } from '../ui/FarmHud'
import type { StarReveal } from '../ui/StarReveal'
import type { LevelUpCelebration } from '../ui/levelUp/LevelUpCelebration'
import { DEFAULT_FLIGHT, FlyingIcons, type ScreenPoint } from '../ui/kit/FlyingIcons'
import type { FloatingLabels, LabelLook } from '../ui/kit/FloatingLabels'
import type { LabelFlight } from '../ui/kit/LabelFlight'
import type { Toast } from '../ui/kit/Toast'
import type { Box } from '../names/nameBox'
import { aboveTouch, clearOfFarmer, clearOfTargets, type ScreenSize } from '../ui/kit/touchPoint'

/** Units of a harvest shown flying to the bag, at most. */
const MAX_HARVEST_FLYING = 3
/** Réis per flying coin in a payout burst (more réis, more coins, up to FEEL.maxCoinsFlying). */
const REIS_PER_COIN = 50
const ENERGY_ICON = 'energia'

/**
 * The farm's game feel: turns feedback events into motion and sound. Every answer to a touch starts above the
 * touched spot (aboveTouch), never under the thumb: a harvest flies into the bag, its stars pop in one by one and its
 * XP flies into the Nível, energy spent rises as "-2", a new Nível gets its show; Danilo's payout flies coins into
 * the réis. State itself is drawn by the widgets watching the store.
 */
export class FarmFeel {
  constructor(
    feedback: GameFeedback,
    private readonly parts: {
      flying: FlyingIcons
      labels: FloatingLabels
      stars: StarReveal
      /** One of the jar's creatures, bringing what the rested bonus adds to a harvest's XP: only a farm has harvests. */
      bonusBringer?: BonusBringer
      levelUp: LevelUpCelebration
      toast: Toast
      hud: FarmHud
      bag: BagPanel
      bagFullNote: BagFullNote
      /** The paper naming the tool a thing asks for (#182). */
      toolNote: PaperNote
      audio: GameAudio
      screen: () => ScreenSize
      /** The farmer on the screen: his middle and the top of his head (answers never sit on his face). */
      farmer: () => { x: number; headTop: number }
      /** What hangs on the screen for a finger (a queue's numbers, open bubbles): answers start clear of it. */
      targets?: () => readonly Box[]
      /** Where payout coins start on the screen (the box, or the top of the screen when it is off screen). */
      payoutFrom: () => ScreenPoint
    },
  ) {
    feedback.on('harvested', (event) => this.harvested(event))
    feedback.on('collected', (event) => this.collected(event))
    feedback.on('toolStowed', (event) => this.toolStowed(event))
    feedback.on('harvestJudged', (event) => this.harvestJudged(event))
    feedback.on('earned', (event) => this.earned(event))
    feedback.on('levelUp', (event) => this.levelUp(event))
    feedback.on('worked', (event) => this.worked(event))
    feedback.on('canEmptied', (event) => this.canEmptied(event))
    feedback.on('canRefused', () => this.parts.toast.show(CAN_FEEL.emptyHint, CAN_FEEL.icon))
    feedback.on('canFilled', (event) => this.canFilled(event))
    feedback.on('noEnergy', () => {
      this.parts.audio.play(SOUND.denied)
      this.parts.hud.refuseEnergy()
    })
    feedback.on('theftRefused', () => this.parts.hud.refuseTheft())
    feedback.on('paid', (event) => this.paid(event))
    feedback.on('bagFull', (event) => this.bagFull(event))
    feedback.on('toolMissing', (event) => this.toolMissing(event))
  }

  /** Either notice keeps the same denial sound and bounce on the Bolsa. */
  private bagFull(event: FeedbackEvents['bagFull']): void {
    const { audio, bag, bagFullNote } = this.parts
    audio.play(SOUND.denied)
    if ('toast' in event) this.parts.toast.show(BAG_FULL_NOTE.text, BAG_FULL_NOTE.icon)
    else bagFullNote.show(this.above(event))
    bag.refuseFull()
  }

  /** A tool too weak: the paper over what was touched names the one it asks for, then shrinks away (#182). */
  private toolMissing(event: FeedbackEvents['toolMissing']): void {
    this.parts.audio.play(SOUND.denied)
    this.parts.toolNote.show(event.text, event.iconId, this.above(event), event.holdMs)
  }

  /** A sheet covers the world: his work goes on behind it, and nothing of it is written over the paper (critic). */
  private get isCovered(): boolean {
    const { bag, hud } = this.parts
    return bag.isOpen || hud.isMenuOpen
  }

  private above(event: { screenX: number; screenY: number }): ScreenPoint {
    const { screen, farmer } = this.parts
    return this.offTargets(clearOfFarmer(aboveTouch({ x: event.screenX, y: event.screenY }, screen()), farmer()))
  }

  private offTargets(point: ScreenPoint): ScreenPoint {
    return clearOfTargets(point, this.parts.targets?.() ?? [])
  }

  private harvested(event: FeedbackEvents['harvested']): void {
    const { flying, bag, audio } = this.parts
    let first = true
    flying.fly(
      event.itemId,
      this.above(event),
      () => bag.buttonCentre(),
      Math.min(MAX_HARVEST_FLYING, event.qty),
      () => {
        bag.pulseButton()
        if (first) audio.play(SOUND.itemIn)
        first = false
      },
    )
  }

  /** Not an answer to a touch: it starts right where the thing lies, so it reads as that thing going into the bag. */
  private collected(event: FeedbackEvents['collected']): void {
    const { flying, bag, audio } = this.parts
    flying.fly(
      event.iconId,
      { x: event.screenX, y: event.screenY },
      () => bag.buttonCentre(),
      1,
      () => {
        bag.pulseButton()
        if (event.qty) this.parts.labels.rise('+' + event.qty, bag.buttonCentre())
        audio.play(SOUND.itemIn)
      },
      { ...DEFAULT_FLIGHT, startScale: event.fromScale ?? 1, trail: event.trail },
    )
  }

  /** The tool goes back into the Bolsa: it shows where the tool went, so putting it away never reads as an error. */
  private toolStowed(event: FeedbackEvents['toolStowed']): void {
    const { flying, bag, audio } = this.parts
    flying.fly(
      event.iconId,
      { x: event.screenX, y: event.screenY },
      () => bag.buttonMouth(),
      1,
      () => {
        bag.nudgeButton()
        audio.play(SOUND.toolStowed)
      },
      TOOL_CHIP.stowFlight,
    )
  }

  /**
   * The server's roll: the stars pop over the plant, the XP rises over them and flies into the Nível. While the rested
   * bonus lasts, one of the jar's creatures touches it as the last star lands and what it adds pops in (#206).
   */
  private harvestJudged(event: FeedbackEvents['harvestJudged']): void {
    const { stars, audio } = this.parts
    const at = this.above(event)
    if (event.stars > 0) {
      stars.reveal(event.stars, at, (i) => audio.play(SOUND.confirm, STAR_TICK_STEPS[i] ?? 0))
    }
    if (event.xp <= 0) return
    const xpAt = this.offTargets({ x: at.x, y: at.y - (event.stars > 0 ? XP_LABEL.above : 0) })
    if (this.isCovered) this.xpLanded()
    else if (event.restedXp > 0) this.flyBonusXp(event, xpAt)
    else this.flyXp(event.xp, xpAt, { holdMs: XP_LABEL.holdMs + Math.max(0, event.stars - 1) * STAR_REVEAL.everyMs })
  }

  /** The plant's own XP, and what the bonus adds brought to it: "x2", or "+37" when the last of it covers only a part. */
  private flyBonusXp({ xp, restedXp, stars }: FeedbackEvents['harvestJudged'], at: ScreenPoint): void {
    const { labels, bonusBringer } = this.parts
    const { bonus } = XP_LABEL
    const plantXp = xp - restedXp
    const tagPopsMs = labels.busy ? bonus.inRowMs : Math.max(bonus.leastMs, stars * STAR_REVEAL.everyMs)
    const flight = this.flyXp(plantXp, at, {
      holdMs: bonus.holdMs,
      tag: { text: restedXp === plantXp ? bonus.double : bonus.part(restedXp), tint: bonus.tint },
      tagPopsMs,
    })
    bonusBringer?.bring(at, tagPopsMs, () => flight.corner)
  }

  /**
   * Side work's XP (#404): the same "+N XP" as a harvest, rising from where the work happened (whole XP only), one
   * row above the blow's "-2" so the two never overlap.
   */
  private earned(event: FeedbackEvents['earned']): void {
    const xp = Math.floor(event.xp)
    if (xp <= 0) return
    if (this.isCovered) {
      this.xpLanded()
      return
    }
    const at = this.above(event)
    this.flyXp(xp, this.offTargets({ x: at.x, y: at.y - XP_LABEL.above }), { holdMs: XP_LABEL.holdMs })
  }

  /** "+N XP" rises at `at`, holds, then flies into the Nível medal. */
  private flyXp(xp: number, at: ScreenPoint, look: Omit<LabelLook, 'flyMs'>): LabelFlight {
    const { labels, hud, audio } = this.parts
    return labels.riseThenFly(
      XP_LABEL.text(xp),
      at,
      () => hud.levelCentre(),
      { ...look, flyMs: XP_LABEL.flyMs },
      { tag: () => audio.play(SOUND.confirm, XP_LABEL.bonus.semitones), land: () => this.xpLanded() },
    )
  }

  /** XP is in the ring: it fills, and a new Nível may start its show. */
  private xpLanded(): void {
    const { hud, audio, levelUp } = this.parts
    hud.pulseLevel()
    audio.play(SOUND.xpIn)
    levelUp.xpLanded()
  }

  /** A new Nível: its show starts when the harvest's "+XP" lands in the ring (LevelUpCelebration). */
  private levelUp(event: FeedbackEvents['levelUp']): void {
    this.parts.levelUp.arm(event.from, event.to)
  }

  private worked(event: FeedbackEvents['worked']): void {
    if (event.energy <= 0) return
    if (!this.isCovered) this.parts.labels.rise(`-${event.energy}`, this.above(event), ENERGY_ICON)
    this.parts.hud.pulseEnergy()
  }

  /** The last drops: a low sputter and "Regador vazio" over the farmer. */
  private canEmptied(event: FeedbackEvents['canEmptied']): void {
    this.parts.labels.rise(CAN_FEEL.empty, this.above(event), CAN_FEEL.icon, CAN_FEEL.labelMs)
    this.parts.audio.play(SOUND.drawWater, CAN_FEEL.lastDropsSemitones)
  }

  /** Water pours into the can: its sound and "Regador cheio" right over the farmer's hat (the event's point). */
  private canFilled(event: FeedbackEvents['canFilled']): void {
    this.parts.labels.rise(CAN_FEEL.full, { x: event.screenX, y: event.screenY }, CAN_FEEL.icon, CAN_FEEL.labelMs)
    this.parts.audio.play(SOUND.water)
    this.parts.audio.play(SOUND.drawWater)
  }

  /** Danilo paid (he said so, or his note did): the coins fly into the réis pill. */
  private paid(event: FeedbackEvents['paid']): void {
    const { flying, hud, audio } = this.parts
    const { reis } = event
    audio.play(SOUND.sell)
    const coins = Math.max(1, Math.min(FEEL.maxCoinsFlying, Math.ceil(reis / REIS_PER_COIN)))
    // The réis roll up from the first coin's landing to the last one's (the told payout shows right after this).
    const look = { ...DEFAULT_FLIGHT, delayMs: event.afterMs ?? 0 }
    const { firstMs, spreadMs } = FlyingIcons.landings(coins, look)
    hud.rollNextRiseOver({ delayMs: firstMs, durationMs: Math.max(spreadMs, FEEL.countUpMs) })
    let landed = 0
    flying.fly(
      COIN_ICON,
      event.from ?? this.parts.payoutFrom(),
      () => hud.coinCentre(),
      coins,
      () => {
        if (landed++ === 0) hud.showChange(reis)
        hud.pulseCoin()
        audio.play(SOUND.coin)
      },
      look,
    )
  }
}
