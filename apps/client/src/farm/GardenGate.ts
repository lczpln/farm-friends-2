import {
  FARM_COMMAND,
  FARM_REFUSAL,
  fenceHop,
  gardenSign,
  isCellInGarden,
  nextGardenStep,
  PIECE_REACH_TILES,
  tileToWorld,
  vec2,
  type CommandOutcome,
  type FarmCommand,
  type FieldOrigin,
  type GardenSize,
  type GardenStep,
  type GroundPolygon,
  type Vec2,
} from '@ff2/shared'
import Phaser from 'phaser'
import type { GameAudio } from '../audio/GameAudio'
import { BUBBLE_PAPER_KEY } from '../constants/assets'
import { SOUND } from '../constants/audio'
import { DEPTH } from '../constants/depth'
import { EFFECT } from '../constants/effects'
import { HUD_FONT_KEY, ICONS_KEY } from '../constants/entry'
import { FENCE_HOP, GARDEN_GATE, GARDEN_GATE_TEXT } from '../constants/gardenGate'
import { BUBBLE_FEEL, TAP_OUTLINE } from '../constants/interaction'
import { NOTICE_SCENE } from '../constants/entryArt'
import { COIN_ICON, FEEL, LABEL_FONT_KEY, UI_DEPTH } from '../constants/ui'
import type { Player } from '../entities/Player'
import type { PlayerStore } from '../state/PlayerStore'
import type { BagPanel } from '../ui/BagPanel'
import type { FarmHud } from '../ui/FarmHud'
import { formatReis } from '../ui/formatReis'
import { iconFrame } from '../ui/icons'
import type { FloatingLabels } from '../ui/kit/FloatingLabels'
import { CutPaper } from '../ui/kit/CutPaper'
import type { FlyingIcons } from '../ui/kit/FlyingIcons'
import { pressFeel, shakeFeel, squashFeel } from '../ui/kit/feel'
import type { Toast } from '../ui/kit/Toast'
import type { GroundShadows } from '../world/GroundShadows'
import type { FarmSession } from './FarmSession'
import { GardenFence } from './GardenFence'
import type { ScreenSpace } from './ScreenSpace'
import type { WorkEffects } from './WorkEffects'

/** Where the garden's size comes from: the owner's doc, or (a visitor) the room's state. */
export interface GardenSource {
  size: () => GardenSize
}

export interface GardenGateParts {
  scene: Phaser.Scene
  origin: FieldOrigin
  shadows: GroundShadows
  player: Player
  audio: GameAudio
  effects: WorkEffects
  space: ScreenSpace
  source: GardenSource
  /** The ground blocks again (the fence moved). */
  reblock: () => void
  /** On one's own farm: the sign takes réis. A visitor only sees the fence grow. */
  owner?: {
    session: FarmSession
    store: PlayerStore
    hud: FarmHud
    bag: BagPanel
    flying: FlyingIcons
    labels: FloatingLabels
    toast: Toast
    walkTo: (u: number, v: number, onArrival?: () => void) => void
  }
}

/** How far in front of the sign the farmer stands to pay (tiles). */
const SIGN_STAND_TILES = 0.7

/**
 * The garden gate (#139, #314): the fence round the garden, and its sign. On one's own farm a paper bubble hangs over
 * the sign: grey with the Nível while the next step is locked, the price once it can be paid. A tap on it walks the
 * farmer to the sign and pays: the coins fly from the Bolsa to the sign, the side of the fence that grows jumps out a
 * cell, board by board, the new strip of grass lights up and "Horta maior!" shows. Whoever stands where the fence lands
 * hops out with it. The server decides; the show plays on the prediction and a refusal puts the fence back.
 */
export class GardenGate {
  readonly fence: GardenFence
  private readonly bubble: Phaser.GameObjects.Container
  private readonly paper: Phaser.GameObjects.Image
  private readonly icon: Phaser.GameObjects.Image
  private readonly label: Phaser.GameObjects.BitmapText
  private readonly coin: Phaser.GameObjects.Image
  private readonly tag: CutPaper
  /** How far under the bubble's centre the tag ends. */
  private tagFoot = 0
  private readonly catcher: Phaser.GameObjects.Zone
  private readonly showObjects: Phaser.GameObjects.GameObject[] = []
  private readonly timers: Phaser.Time.TimerEvent[] = []
  /** The garden size the show plays to, while one plays. */
  private showing: GardenSize | null = null
  /** The farmer's landing while they hop out with the fence. */
  private landing: Vec2 | null = null
  private swayTimer: Phaser.Time.TimerEvent | undefined
  /** The sign beckons until it is first tapped (or a step is paid) in this visit. */
  private beckoning = true
  /** Whether the bubble is up: only after a tap on the sign (or a level-up, a refused tilling), for a while. */
  private open = false
  private foldTimer: Phaser.Time.TimerEvent | undefined
  /**
   * The Nível the bubble's face shows (#140): it catches up with the doc only when the level-up's "Horta maior" tag
   * reaches the sign (levelOpened), so the price never shows before the show says the garden can grow.
   */
  private faceLevel: number
  /** A level-up opened the next step; the price pops once the sign is in view (#140). */
  private popPending = false

  constructor(private readonly parts: GardenGateParts) {
    const { scene, origin, shadows, source } = parts
    this.faceLevel = parts.owner?.store.doc.progress.level ?? 0
    this.fence = new GardenFence(scene, origin, shadows, source.size(), {
      landed: (u, v, index) => this.boardLanded(u, v, index),
      grew: () => parts.audio.play(SOUND.confirm, GARDEN_GATE.growTickSemitones),
      moved: () => parts.reblock(),
    })
    this.paper = scene.add.image(0, 0, BUBBLE_PAPER_KEY)
    this.icon = scene.add.image(0, 0, ICONS_KEY, iconFrame(scene, GARDEN_GATE.icon))
    this.label = scene.add.bitmapText(0, 0, LABEL_FONT_KEY, '').setOrigin(0, 0)
    this.coin = scene.add.image(0, 0, ICONS_KEY, iconFrame(scene, COIN_ICON)).setOrigin(0, 0.5)
    // The kit's paper is a screen piece; here it rides the world bubble.
    this.tag = new CutPaper(scene, NOTICE_SCENE.strip, FEEL.toastCorner, 0)
    for (const part of this.tag.parts) part.setScrollFactor(1)
    this.bubble = scene.add
      .container(0, 0, [this.paper, this.icon, ...this.tag.parts, this.coin, this.label])
      .setDepth(DEPTH.bubbles)
      .setVisible(false)
    this.paper.setInteractive().on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, () => this.tapped())
    // While the show plays, a tap anywhere hurries it (like the level-up show).
    this.catcher = scene.add
      .zone(0, 0, scene.scale.width, scene.scale.height)
      .setOrigin(0, 0)
      .setScrollFactor(0)
      .setDepth(UI_DEPTH)
      .setInteractive()
      .on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, () => this.hurry())
    this.catcher.disableInteractive()
    this.refreshBubble()
    if (parts.owner) {
      // The sign itself is what one taps: it brings the bubble up.
      this.fence.sign.setInteractive().on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, () => this.signTapped())
      parts.owner.session.on('answered', (command, outcome) => this.answered(command, outcome))
      parts.owner.store.onChange(() => this.follow())
      this.swayTimer = scene.time.addEvent({
        delay: GARDEN_GATE.beckon.everyMs,
        loop: true,
        callback: () => this.beckon(),
      })
    }
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.destroy())
  }

  /** The farmer may not walk while the fence moves over them. */
  get busy(): boolean {
    return this.showing !== null
  }

  owns(gameObject: Phaser.GameObjects.GameObject): boolean {
    return gameObject === this.paper || gameObject === this.catcher || gameObject === this.fence.sign
  }

  /** The fence's footprints, for the ground's blockers. */
  footprints(): GroundPolygon[] {
    return this.fence.footprints() as GroundPolygon[]
  }

  /** Each frame: on a visitor's screen the owner's garden may have grown; on the owner's a price may wait to pop. */
  update(): void {
    if (!this.parts.owner) this.follow()
    else this.popWhenSeen()
  }

  /** Where the sign's bubble stands in the world, or undefined while it is folded (scripted checks). */
  bubbleCentre(): { x: number; y: number } | undefined {
    return this.bubble.visible ? { x: this.bubble.x, y: this.bubble.y } : undefined
  }

  /** The middle of the sign in the world (it is what one taps; scripted checks). */
  signCentre(): { x: number; y: number } {
    return this.fence.sign.getCenter(vec2())
  }

  /**
   * Where the sign's bubble comes up, on the screen (it may lie beyond the screen's edge), and whether it is in view,
   * folded or not; undefined when there is no step left. A level-up's "Horta maior" tag flies there (#140).
   */
  bubbleOnScreen(): { x: number; y: number; inView: boolean } | undefined {
    if (!this.parts.owner || !nextGardenStep(this.fence.garden)) return undefined
    const at = this.parts.space.toScreen(this.bubble)
    const { width, height } = this.parts.scene.scale
    return { ...at, inView: at.x >= 0 && at.y >= 0 && at.x <= width && at.y <= height }
  }

  /**
   * A new Nível opened the fence's next step (#140): once the level-up's tag has reached the sign, the bubble pops up
   * with the price and a sway, and folds away a while later. Off screen the pop waits until the sign comes into view
   * (update), so it is always seen.
   */
  levelOpened(): void {
    if (!this.parts.owner) return
    this.popPending = true
    this.popWhenSeen()
  }

  private popWhenSeen(): void {
    if (!this.popPending || !this.parts.owner || this.showing || !this.bubbleOnScreen()?.inView) return
    this.popPending = false
    this.faceLevel = this.parts.owner.store.doc.progress.level
    this.unfold(GARDEN_GATE.shownStayMs, GARDEN_GATE.opened)
  }

  /** Tilling outside the fence was refused: the sign's bubble comes up, saying where and when the fence grows. */
  pulse(): void {
    if (this.open) pressFeel(this.parts.scene, [this.bubble])
    else this.unfold(GARDEN_GATE.shownStayMs)
  }

  // --- The size shown follows the doc (or the room) ------------------------------------------------------------------

  private follow(): void {
    const size = this.parts.source.size()
    const shown = this.showing ?? this.fence.garden
    if (size.cols === shown.cols && size.rows === shown.rows) return
    const grew = size.cols * size.rows > shown.cols * shown.rows
    if (grew && !this.parts.owner) {
      // A visitor sees the owner's fence move, and hops out with it like the owner.
      this.playFence(this.fence.garden, size, 0)
      return
    }
    // The server said otherwise (a refusal): the fence stands as the doc has it.
    if (this.showing && !grew) this.finish()
    this.fence.showAt(size)
    this.refreshBubble()
  }

  // --- The bubble on the sign ----------------------------------------------------------------------------------------

  /** A tap on the sign brings the bubble up; a second tap while it is up folds it. */
  private signTapped(): void {
    if (this.showing || !nextGardenStep(this.fence.garden)) return
    if (this.open) {
      this.fold()
      return
    }
    this.beckoning = false
    this.parts.audio.play(SOUND.tap)
    squashFeel(this.parts.scene, this.fence.sign, GARDEN_GATE.beckon)
    this.unfold(this.payable() ? GARDEN_GATE.openStayMs : GARDEN_GATE.lockedStayMs)
  }

  /** The bubble springs up over the sign (like the action bubbles) and folds away by itself after `stayMs`. */
  private unfold(
    stayMs: number,
    look: { fromScale: number; ms: number; semitones: number } = GARDEN_GATE.unfold,
  ): void {
    if (!this.parts.owner || this.showing || !nextGardenStep(this.fence.garden)) return
    const { scene, audio } = this.parts
    this.open = true
    this.refreshBubble()
    scene.tweens.killTweensOf(this.bubble)
    this.bubble.setScale(look.fromScale)
    scene.tweens.add({
      targets: this.bubble,
      scale: 1,
      duration: look.ms,
      ease: BUBBLE_FEEL.inEase,
      onComplete: () => this.sway(),
    })
    audio.play(SOUND.bubbles, look.semitones)
    this.foldTimer?.remove(false)
    this.foldTimer = scene.time.delayedCall(stayMs, () => this.fold())
  }

  /** The bubble shrinks away. */
  private fold(): void {
    this.foldTimer?.remove(false)
    this.foldTimer = undefined
    if (!this.open) return
    this.open = false
    const { scene } = this.parts
    scene.tweens.killTweensOf(this.bubble)
    if (!this.bubble.visible) return
    scene.tweens.add({
      targets: this.bubble,
      scale: BUBBLE_FEEL.outScale,
      alpha: 0,
      duration: BUBBLE_FEEL.outMs,
      onComplete: () => {
        if (!this.open) this.bubble.setVisible(false)
      },
    })
  }

  /** Whether the next step can be paid now (its Nível reached, as the bubble's face shows it). */
  private payable(): boolean {
    const next = nextGardenStep(this.fence.garden)
    return next !== undefined && this.faceLevel >= next.level
  }

  /** Lays the bubble out for the next step; it shows only while open. */
  private refreshBubble(): void {
    const owner = this.parts.owner
    const next = nextGardenStep(this.fence.garden)
    if (!owner || !next || this.showing) {
      this.open = false
      this.bubble.setVisible(false)
      return
    }
    const unlocked = this.faceLevel >= next.level
    this.paper.setAlpha(unlocked ? 1 : GARDEN_GATE.lockedPaperAlpha)
    this.icon.setAlpha(unlocked ? 1 : GARDEN_GATE.lockedIconAlpha)
    this.coin.setVisible(unlocked)
    this.label.setText(unlocked ? formatReis(next.price) : GARDEN_GATE_TEXT.level(next.level))
    const { labelGap, tagPadX, tagPadY } = GARDEN_GATE
    const coinWidth = unlocked ? this.coin.width + labelGap : 0
    const lineHeight = Math.max(this.label.height, unlocked ? this.coin.height : 0)
    const width = coinWidth + this.label.width + tagPadX * 2
    const height = lineHeight + tagPadY * 2
    const tagLeft = -Math.round(width / 2)
    const tagTop = Math.round(this.paper.height / 2) + labelGap
    this.tag.place(tagLeft, tagTop, width, height)
    this.tagFoot = tagTop + height
    const middle = tagTop + tagPadY + Math.round(lineHeight / 2)
    this.coin.setPosition(tagLeft + tagPadX, middle)
    this.label.setPosition(tagLeft + tagPadX + coinWidth, middle - Math.round(this.label.height / 2))
    this.placeBubble()
    this.bubble.setVisible(this.open).setScale(1).setAngle(0).setAlpha(1)
  }

  private placeBubble(): void {
    const foot = tileToWorld(this.fence.signFoot.u, this.fence.signFoot.v, vec2())
    this.bubble.setPosition(Math.round(foot.x), Math.round(foot.y - GARDEN_GATE.bubbleLift - this.tagFoot))
  }

  /** Until the sign is first tapped, while a step can be paid and afforded, it nods with a glint: something to tap. */
  private beckon(): void {
    const owner = this.parts.owner
    const next = nextGardenStep(this.fence.garden)
    if (!owner || !next || !this.beckoning || this.open || this.showing || !this.payable()) return
    // Only someone who can pay is beckoned: no glint over an empty purse.
    if (owner.store.doc.wallet.reis < next.price) return
    squashFeel(this.parts.scene, this.fence.sign, GARDEN_GATE.beckon)
    this.parts.scene.time.delayedCall(GARDEN_GATE.beckon.ms, () => this.glint())
  }

  /** A coin glint at the top of the sign's board, in two frames: a spark, then a dot. */
  private glint(): void {
    const { colour, size, smallSize, frameMs, below } = GARDEN_GATE.glint
    const top = this.fence.sign.getTopCenter(vec2())
    const spark = this.parts.scene.add
      .rectangle(Math.round(top.x), Math.round(top.y + below), size, size, colour)
      .setDepth(this.fence.sign.depth + 1)
    this.parts.scene.time.delayedCall(frameMs, () => spark.setScale(smallSize / size))
    this.parts.scene.time.delayedCall(frameMs * 2, () => spark.destroy())
  }

  /** The open price sways once, to be seen. */
  private sway(): void {
    if (!this.parts.owner || !this.open || !this.payable()) return
    const { degrees, swings, ms } = GARDEN_GATE.sway
    const swing = { t: 0 }
    this.parts.scene.tweens.add({
      targets: swing,
      t: 1,
      duration: ms,
      onUpdate: () => this.bubble.setAngle(Math.sin(swing.t * Math.PI * 2 * swings) * degrees * (1 - swing.t)),
      onComplete: () => this.bubble.setAngle(0),
    })
  }

  // --- Paying ------------------------------------------------------------------------------------------------------

  private tapped(): void {
    const owner = this.parts.owner
    const next = nextGardenStep(this.fence.garden)
    if (!owner || !next || this.showing) return
    const { audio, player } = this.parts
    audio.play(SOUND.tap)
    pressFeel(this.parts.scene, [this.bubble])
    if (owner.store.doc.progress.level < next.level) {
      audio.play(SOUND.denied)
      owner.toast.show(GARDEN_GATE_TEXT.locked(next.level), GARDEN_GATE.icon)
      return
    }
    // Paying: the bubble stays up while the farmer walks to the sign.
    this.foldTimer?.remove(false)
    const sign = gardenSign(this.parts.origin, this.fence.garden)
    const near = Math.hypot(player.position.x - sign.u, player.position.y - sign.v) <= PIECE_REACH_TILES
    if (near) this.pay(next)
    else owner.walkTo(sign.u, sign.v + SIGN_STAND_TILES, () => this.pay(next))
  }

  private pay(step: GardenStep): void {
    const owner = this.parts.owner!
    const { audio, scene } = this.parts
    const have = owner.store.doc.wallet.reis
    if (have < step.price) {
      shakeFeel(scene, [this.bubble], GARDEN_GATE.shake)
      owner.hud.blinkCoinShort(GARDEN_GATE.pillBlinks)
      audio.play(SOUND.denied)
      owner.toast.show(GARDEN_GATE_TEXT.missing(formatReis(step.price - have)), COIN_ICON)
      this.foldTimer = scene.time.delayedCall(GARDEN_GATE.lockedStayMs, () => this.fold())
      return
    }
    const from = this.fence.garden
    const to = { cols: step.cols, rows: step.rows }
    // The show owns the fence before the prediction grows the doc, so the store's change does not lay it at once.
    this.startShow(to)
    const outcome = owner.session.run({ type: FARM_COMMAND.growGarden })
    if (outcome.refusal) {
      this.showing = null
      this.catcher.disableInteractive()
      audio.play(SOUND.denied)
      if (outcome.refusal === FARM_REFUSAL.notEnoughMoney) owner.hud.blinkCoinShort(GARDEN_GATE.pillBlinks)
      return
    }
    this.playPaid(from, to, step)
  }

  /** The server took the step: nothing more to show (the show played on the prediction). */
  private answered(command: FarmCommand, outcome: CommandOutcome): void {
    if (command.type !== FARM_COMMAND.growGarden || outcome.refusal) return
    this.refreshBubble()
  }

  /** The whole paid show, from the bubble's burst to the next step's bubble. */
  private playPaid(from: GardenSize, to: GardenSize, step: GardenStep): void {
    const owner = this.parts.owner!
    const { scene, audio } = this.parts
    // 0 to 400 ms: the bubble sways under the finger and bursts.
    this.sway()
    this.at(GARDEN_GATE.burstAtMs - BUBBLE_FEEL.popMs, () => {
      audio.play(SOUND.bubbles)
      this.burst()
    })
    // 520 ms: coins arc from the Bolsa to the sign, the réis count down.
    this.at(GARDEN_GATE.coinsAtMs, () => {
      const signOnScreen = () => this.parts.space.toScreen(this.fence.sign)
      let landed = 0
      owner.labels.rise(`-${formatReis(step.price)}`, owner.hud.coinCentre())
      owner.flying.fly(COIN_ICON, owner.bag.buttonCentre(), signOnScreen, GARDEN_GATE.coins, () => {
        landed++
        squashFeel(scene, this.fence.sign, {
          scaleX: 1,
          scaleY: GARDEN_GATE.signSquash.scaleY,
          ms: GARDEN_GATE.signSquash.ms,
        })
        if (landed < GARDEN_GATE.coins) audio.playInRow(SOUND.coin)
        else audio.play(SOUND.buy)
      })
    })
    // 1400 ms: the sign hops and the gate creaks.
    this.at(GARDEN_GATE.signHopAtMs, () => {
      audio.play(SOUND.gate)
      this.hopSign()
    })
    this.playFence(from, to, GARDEN_GATE.boardsAtMs, step)
  }

  /** From the boards to the end: the fence moves, the farmers hop, the strip lights up, the title shows. */
  private playFence(from: GardenSize, to: GardenSize, boardsAtMs: number, step?: GardenStep): void {
    if (!this.showing) this.startShow(to)
    this.fence.grow(to, boardsAtMs)
    const landing = fenceHop(this.parts.origin, from, to, this.parts.player.position)
    if (landing) this.at(boardsAtMs, () => this.hopFarmer(landing, to))
    const flashAt = boardsAtMs + GARDEN_GATE.flashAtMs - GARDEN_GATE.boardsAtMs
    this.at(flashAt, () => this.lightStrip(from, to))
    if (step) {
      this.at(boardsAtMs + GARDEN_GATE.titleAtMs - GARDEN_GATE.boardsAtMs, () => this.title(step, from, to))
      this.at(boardsAtMs + GARDEN_GATE.endAtMs - GARDEN_GATE.boardsAtMs, () => this.finish())
    } else {
      this.at(flashAt + GARDEN_GATE.flashMs, () => this.finish())
    }
  }

  private startShow(to: GardenSize): void {
    this.foldTimer?.remove(false)
    // The bubble bursts in the show; when the show ends it stays folded.
    this.open = false
    this.beckoning = false
    this.showing = to
    this.catcher.setInteractive()
  }

  /** The show is over (or hurried): the fence and the farmer stand where they go; the bubble stays folded. */
  private finish(): void {
    for (const timer of this.timers) timer.remove(false)
    this.timers.length = 0
    for (const object of this.showObjects) object.destroy()
    this.showObjects.length = 0
    const landing = this.landing
    this.landing = null
    if (landing) this.parts.player.endLeap(landing.x, landing.y)
    const to = this.showing
    this.showing = null
    this.catcher.disableInteractive()
    if (to) this.fence.showAt(to)
    this.refreshBubble()
  }

  private hurry(): void {
    if (!this.showing) return
    const to = this.showing
    this.parts.scene.time.delayedCall(GARDEN_GATE.hurryMs, () => {
      if (this.showing === to) this.finish()
    })
  }

  private at(ms: number, run: () => void): void {
    this.timers.push(this.parts.scene.time.delayedCall(ms, run))
  }

  // --- The beats -----------------------------------------------------------------------------------------------------

  /** The bubble bursts into paper specks, like a chosen action bubble. */
  private burst(): void {
    const { scene } = this.parts
    const { x, y } = this.bubble
    scene.tweens.add({
      targets: this.bubble,
      scale: BUBBLE_FEEL.popScale,
      alpha: 0,
      duration: BUBBLE_FEEL.popMs,
      onComplete: () => this.bubble.setVisible(false),
    })
    for (let i = 0; i < BUBBLE_FEEL.specks; i++) {
      const angle = (i / BUBBLE_FEEL.specks) * Math.PI * 2
      const speck = scene.add
        .rectangle(x, y, BUBBLE_FEEL.speckSize, BUBBLE_FEEL.speckSize, BUBBLE_FEEL.speckColours[i % 3])
        .setDepth(DEPTH.bubbles)
      this.showObjects.push(speck)
      scene.tweens.add({
        targets: speck,
        x: x + Math.round(Math.cos(angle) * BUBBLE_FEEL.speckReach),
        y: y + Math.round(Math.sin(angle) * BUBBLE_FEEL.speckReach),
        alpha: 0,
        duration: BUBBLE_FEEL.speckMs,
        ease: 'Quad.easeOut',
      })
    }
  }

  private hopSign(): void {
    const sign = this.fence.sign
    const { height, ms } = GARDEN_GATE.signHop
    const home = sign.y
    this.parts.scene.tweens.add({
      targets: sign,
      y: home - height,
      duration: ms / 2,
      yoyo: true,
      ease: 'Quad.easeOut',
      onComplete: () => sign.setY(home),
    })
  }

  /** A board landed: dust at its foot, a short shake, a knock climbing the scale. */
  private boardLanded(u: number, v: number, index: number): void {
    const { effects, audio, scene } = this.parts
    effects.playAtPoint(EFFECT.dust, u, v)
    scene.cameras.main.shake(GARDEN_GATE.board.shakeMs, GARDEN_GATE.board.shakeIntensity)
    if (index === 0) audio.play(SOUND.fenceKnock, 0)
    else audio.playInRow(SOUND.fenceKnock)
  }

  /** The farmer stands where the moving side lands: they hop out with the first board. */
  private hopFarmer(landing: Vec2, to: GardenSize): void {
    const { player, origin } = this.parts
    this.landing = landing
    player.leapTo(landing.x, landing.y, FENCE_HOP, () => {
      this.landing = null
      player.face(origin.u + (to.cols + 2) / 2, origin.v + (to.rows + 2) / 2)
    })
  }

  /** The new strip of grass flashes light and sparkles pop over it. */
  private lightStrip(from: GardenSize, to: GardenSize): void {
    const { scene, origin } = this.parts
    const cells = newCells(origin, from, to)
    if (cells.length === 0) return
    for (const cell of cells) {
      const at = tileToWorld(cell.u + 0.5, cell.v + 0.5, vec2())
      const flash = scene.add
        .image(at.x, at.y, TAP_OUTLINE.cellKey)
        .setTintMode(Phaser.TintModes.FILL)
        .setTint(GARDEN_GATE.flashColour)
        .setDepth(DEPTH.groundMarkers)
        .setAlpha(0)
      this.showObjects.push(flash)
      scene.tweens.add({ targets: flash, alpha: GARDEN_GATE.flashAlpha, duration: GARDEN_GATE.flashMs / 2, yoyo: true })
    }
    for (let i = 0; i < GARDEN_GATE.sparkles; i++) {
      const cell = cells[(i * 7) % cells.length]!
      const at = tileToWorld(cell.u + 0.5, cell.v + 0.5, vec2())
      const spark = scene.add
        .image(at.x, at.y, ICONS_KEY, iconFrame(scene, GARDEN_GATE.sparkleIcon))
        .setDepth(DEPTH.bubbles)
        .setScale(0)
      this.showObjects.push(spark)
      scene.tweens.add({
        targets: spark,
        scale: 1,
        y: at.y - GARDEN_GATE.sparkleRise,
        alpha: { from: 1, to: 0 },
        delay: i * (GARDEN_GATE.flashMs / GARDEN_GATE.sparkles),
        duration: GARDEN_GATE.sparkleMs,
        ease: 'Quad.easeOut',
      })
    }
  }

  /** "Horta maior!" and the plots count over the garden; the new cells' outlines blink. */
  private title(step: GardenStep, from: GardenSize, to: GardenSize): void {
    const { scene, origin, audio } = this.parts
    audio.play(SOUND.xpIn)
    const middle = tileToWorld(origin.u + (to.cols + 2) / 2, origin.v + (to.rows + 2) / 2, vec2())
    const title = scene.add
      .bitmapText(Math.round(middle.x), Math.round(middle.y), HUD_FONT_KEY, GARDEN_GATE_TEXT.bigger)
      .setOrigin(0.5, 1)
      .setScale(0)
      .setDepth(DEPTH.bubbles)
    const plots = scene.add
      .bitmapText(
        Math.round(middle.x),
        Math.round(middle.y) + GARDEN_GATE.titleGap,
        LABEL_FONT_KEY,
        GARDEN_GATE_TEXT.plots(step.plots),
      )
      .setOrigin(0.5, 0)
      .setScale(0)
      .setDepth(DEPTH.bubbles)
    this.showObjects.push(title, plots)
    scene.tweens.add({
      targets: [title],
      scale: GARDEN_GATE.titleScale,
      duration: FEEL.popMs * 2,
      ease: 'Back.easeOut',
    })
    scene.tweens.add({ targets: [plots], scale: 1, duration: FEEL.popMs * 2, ease: 'Back.easeOut' })
    for (const cell of newCells(origin, from, to)) {
      const at = tileToWorld(cell.u + 0.5, cell.v + 0.5, vec2())
      const outline = scene.add.image(at.x, at.y, TAP_OUTLINE.cellKey).setDepth(DEPTH.groundMarkers).setAlpha(0)
      this.showObjects.push(outline)
      scene.tweens.add({
        targets: outline,
        alpha: 1,
        duration: GARDEN_GATE.outlineBlinkMs / 2,
        yoyo: true,
        repeat: GARDEN_GATE.outlineBlinks - 1,
      })
    }
  }

  private destroy(): void {
    this.swayTimer?.remove(false)
    for (const timer of this.timers) timer.remove(false)
    this.timers.length = 0
  }
}

/** The cells the garden gained (plots, not the margin). */
function newCells(origin: FieldOrigin, from: GardenSize, to: GardenSize): { u: number; v: number }[] {
  const cells: { u: number; v: number }[] = []
  const reach = 2 + Math.max(to.cols, to.rows)
  for (let v = origin.v; v < origin.v + reach; v++) {
    for (let u = origin.u; u < origin.u + reach; u++) {
      if (isCellInGarden(u, v, origin, to) && !isCellInGarden(u, v, origin, from)) cells.push({ u, v })
    }
  }
  return cells
}
