import {
  bicaBounds,
  clearFenceLanding,
  fenceLines,
  type CollisionGrid,
  checkBuyGardenStep,
  farmContext,
  FARM_COMMAND,
  FARM_REFUSAL,
  fenceHop,
  gardenBounds,
  gardenSign,
  inNextStepsWay,
  isCellInGarden,
  nextGardenStep,
  PIECE_REACH_TILES,
  tileToWorld,
  vec2,
  type FieldOrigin,
  type GardenSize,
  type GardenStep,
  type GroundPolygon,
  type InGardensWay,
  type MapPiece,
  type Vec2,
  type UsePlace,
} from '@ff2/shared'
import Phaser from 'phaser'
import type { GameAudio } from '../audio/GameAudio'
import { SOUND } from '../constants/audio'
import { CAMERA_RECENTRE_MS } from '../constants/camera'
import { DEPTH } from '../constants/depth'
import { EFFECT } from '../constants/effects'
import { HUD_FONT_KEY, ICONS_KEY } from '../constants/entry'
import { FENCE_HOP, GARDEN_GATE, GARDEN_GATE_TEXT } from '../constants/gardenGate'
import { TAP_OUTLINE } from '../constants/interaction'
import { LIGHT_MAP_DEPTH, NIGHT_EFFECT_OVER_MAP } from '../constants/lighting'
import { COIN_ICON, FEEL, UI_DEPTH } from '../constants/ui'
import type { Player } from '../entities/Player'
import type { BubbleCaption } from '../interaction/Interactable'
import type { PlayerStore } from '../state/PlayerStore'
import type { FarmHud } from '../ui/FarmHud'
import { iconFrame } from '../ui/icons'
import { formatReis } from '../ui/formatReis'
import type { FlyingIcons } from '../ui/kit/FlyingIcons'
import { squashFeel } from '../ui/kit/feel'
import type { Toast } from '../ui/kit/Toast'
import type { GroundShadows } from '../world/GroundShadows'
import type { FarmSession } from './FarmSession'
import { DASHED_EDGE } from '../constants/wilds'
import { drawTileRange } from './drawTileRange'
import { GardenFence } from './GardenFence'
import type { ScreenSpace } from './ScreenSpace'
import type { WorkEffects } from './WorkEffects'

/** Where the garden's size comes from: the owner's doc, or (a visitor) the room's state. */
export interface GardenSource {
  size: () => GardenSize
}

export interface GardenGateParts {
  garden?: 'first' | 'second'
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
  /** The ground as it blocks now. */
  collision: () => CollisionGrid
  /** The sign joins the things one taps (its image, as a map piece), and follows it when it moves. */
  tappable: {
    add: (piece: MapPiece, image: Phaser.GameObjects.Image) => void
    moved: (pieceId: number, foot: Vec2) => void
  }
  /** On one's own farm: the sign takes réis. A visitor only sees the fence grow. */
  owner?: {
    session: FarmSession
    store: PlayerStore
    hud: FarmHud
    flying: FlyingIcons
    toast: Toast
    /** Walks the farmer to the nearest place beside something, then uses it. */
    walkBeside: (place: UsePlace, use: () => void) => boolean
    /** Shows what has to move before the garden grows; false when there is nothing to show. */
    pointOut: (things: InGardensWay) => boolean
    /** The view glides to a world point, and back to the farmer. */
    lookAt: (x: number, y: number, ms: number) => void
    recentre: () => void
    /** Whether the view goes where it was sent; false once the player dragged it away. */
    viewFollows: () => boolean
  }
  /** Whether the finger just lifted dragged the view: it is no tap. */
  panned: () => boolean
}

/**
 * The garden gate (#139, #314): the fence round the garden, and its sign. The sign is a thing like any other (Lucas
 * 2026-12-16): a tap outlines it and opens the normal action bubbles, its "Aumentar" bubble carrying the price under
 * it (greyed with the Nível it waits for, or when the purse is short). Choosing it walks the farmer to the sign and
 * pays: the coins fly from the Bolsa to the sign, the side of the fence that grows jumps out a cell, board by board,
 * the new strip of grass lights up and "Horta maior!" shows. Whoever stands where the fence lands hops out with it.
 * The server decides; the show plays on the prediction and a refusal puts the fence back.
 */
export class GardenGate {
  readonly fence: GardenFence
  private readonly catcher: Phaser.GameObjects.Zone
  private readonly showObjects: Phaser.GameObjects.GameObject[] = []
  private readonly timers: Phaser.Time.TimerEvent[] = []
  /** The garden size the show plays to, while one plays. */
  private showing: GardenSize | null = null
  /** The farmer's way out of the fence's new place, from the payment until they land. */
  private hop: { from: Vec2; to: Vec2 } | null = null
  /** The fence started to move: what lands on the sign from here on must not stop its jump. */
  private fenceMoves = false
  /** Every board of the show landed: only then may a tap end it, so the jump is always seen (Lucas 2026-12-23). */
  private fenceClosed = false
  private beckonTimer: Phaser.Time.TimerEvent | undefined
  /** The sign beckons until it is first tapped (or a step is paid) in this visit. */
  private beckoning = true
  /**
   * The Nível the sign's bubble shows (#140): it catches up with the doc only when the level-up's "Horta maior" tag
   * reaches the sign (levelOpened), so the price never shows before the show says the garden can grow.
   */
  private faceLevel: number
  /** The show took the view to the growing side, until it is back on the farmer. */
  private viewSent = false
  /** A level-up opened the next step; the sign answers once it is in view (#140). */
  private popPending = false

  constructor(private readonly parts: GardenGateParts) {
    const { scene, origin, shadows, source } = parts
    this.faceLevel = parts.owner?.store.doc.progress.level ?? 0
    this.fence = new GardenFence(
      scene,
      origin,
      shadows,
      source.size(),
      {
        landed: (u, v, index) => this.boardLanded(u, v, index),
        grew: () => parts.audio.play(SOUND.confirm, GARDEN_GATE.growTickSemitones),
        moved: () => {
          const sign = this.fence.signPiece
          parts.tappable.moved(sign.id, sign.position)
          parts.reblock()
        },
      },
      parts.garden,
    )
    parts.tappable.add(this.fence.signPiece, this.fence.sign)
    // Once the fence closed, a tap anywhere ends the show (like the level-up show).
    this.catcher = scene.add
      .zone(0, 0, scene.scale.width, scene.scale.height)
      .setOrigin(0, 0)
      .setScrollFactor(0)
      .setDepth(UI_DEPTH)
      .setInteractive()
      .on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, () => {
        if (!parts.panned()) this.hurry()
      })
    this.catcher.disableInteractive()
    scene.input.keyboard?.on(Phaser.Input.Keyboard.Events.ANY_KEY_DOWN, this.hurry, this)
    if (parts.owner) {
      parts.owner.store.onChange(() => this.follow())
      this.beckonTimer = scene.time.addEvent({
        delay: GARDEN_GATE.beckon.everyMs,
        loop: true,
        callback: () => this.beckon(),
      })
    }
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.destroy())
  }

  private waterRange?: Phaser.GameObjects.Graphics

  showBicaRange(level: number, group?: Phaser.GameObjects.Container) {
    this.waterRange?.destroy()
    this.waterRange = undefined
    if (level <= 0) return
    const { scene, origin, source } = this.parts
    const lines = scene.add.graphics().setDepth(DEPTH.groundMarkers)
    lines.fillStyle(0x4dcaff, 0.23).lineStyle(DASHED_EDGE.width, 0xa5efff, 1)
    drawTileRange(lines, bicaBounds(origin, source.size(), level), true)
    if (group) group.add(lines.setPosition(-group.x, -group.y))
    else this.waterRange = lines
  }

  lift() {
    return this.fence.lift()
  }

  moveTo(origin: FieldOrigin) {
    Object.assign(this.parts.origin, origin)
    this.fence.showAt(this.parts.source.size())
  }

  /** The farmer may not walk while the fence moves over them. */
  get busy(): boolean {
    return this.showing !== null
  }

  /**
   * The farmer waits for their hop or flies: the server already stands them where they land, so the place on this
   * screen is not reported and its corrections change nothing until they are there.
   */
  get movesFarmer(): boolean {
    return this.hop !== null
  }

  /** The show holds the view away from the farmer: nobody is lost, so the farmer's pin stays away. */
  get guidesView(): boolean {
    return this.viewSent && (this.parts.owner?.viewFollows() ?? false)
  }

  owns(gameObject: Phaser.GameObjects.GameObject): boolean {
    return gameObject === this.catcher
  }

  /** The fence's footprints, for the ground's blockers. */
  footprints(): GroundPolygon[] {
    return this.fence.footprints() as GroundPolygon[]
  }

  /** Each frame: on a visitor's screen the owner's garden may have grown; on the owner's the sign may wait to answer. */
  update(): void {
    if (!this.parts.owner) this.follow()
    else this.answerWhenSeen()
  }

  /** The middle of the sign in the world (it is what one taps; scripted checks). */
  signCentre(): { x: number; y: number } {
    return this.fence.sign.getCenter(vec2())
  }

  /**
   * The sign's top on the screen (it may lie beyond the screen's edge), and whether it is in view; undefined when
   * there is no step left. A level-up's "Horta maior" tag flies there (#140).
   */
  signOnScreen(): { x: number; y: number; inView: boolean } | undefined {
    if (!this.parts.owner || !nextGardenStep(this.fence.garden)) return undefined
    const at = this.parts.space.toScreen(this.fence.sign.getTopCenter(vec2()))
    const { width, height } = this.parts.scene.scale
    return { ...at, inView: at.x >= 0 && at.y >= 0 && at.x <= width && at.y <= height }
  }

  /**
   * A new Nível opened the fence's next step (#140): once the level-up's tag has reached the sign, the sign nods with
   * a glint and a bubble sound, and its bubble shows the price from then on. Off screen it waits until the sign comes
   * into view (update), so it is always seen.
   */
  levelOpened(): void {
    if (!this.parts.owner) return
    this.popPending = true
    this.answerWhenSeen()
  }

  /**
   * What the sign's "Aumentar" bubble carries (owner only): the next step's price, or the Nível it waits for; greyed
   * while locked or while the purse is short. Undefined when the garden is at its largest (no bubble then).
   */
  growBubble(): { caption: BubbleCaption; empty: boolean } | undefined {
    const owner = this.parts.owner
    const next = nextGardenStep(this.fence.garden)
    if (!owner || !next) return undefined
    if (this.faceLevel < next.level) return { caption: { text: GARDEN_GATE_TEXT.level(next.level) }, empty: true }
    const short = owner.store.doc.wallet.reis < next.price
    return { caption: { text: formatReis(next.price), coin: true }, empty: short }
  }

  /** The sign was tapped: it stops beckoning for this visit. */
  tapped(): void {
    this.beckoning = false
  }

  /** "Aumentar" chosen: the farmer walks to the sign (if not there) and pays. */
  choose(): void {
    const owner = this.parts.owner
    const next = nextGardenStep(this.fence.garden)
    if (!owner || !next || this.showing) return
    if (checkBuyGardenStep(this.farmNow(owner), this.parts.garden) === FARM_REFUSAL.fenceBlocked) {
      this.parts.audio.play(SOUND.denied)
      this.sayBlocked()
      return
    }
    const sign = gardenSign(this.parts.origin, this.fence.garden)
    const { player } = this.parts
    const near = Math.hypot(player.position.x - sign.u, player.position.y - sign.v) <= PIECE_REACH_TILES
    if (near) this.pay(next)
    else owner.walkBeside({ position: vec2(sign.u, sign.v), footprint: sign.footprint }, () => this.pay(next))
  }

  private farmNow({ session }: NonNullable<GardenGateParts['owner']>) {
    const { ground, fieldOrigin, wilds, store } = session
    return farmContext({ doc: store.doc, ground, fieldOrigin, wilds }, store.now())
  }

  /** The next step does not fit: shows what the owner has to move, or says that the garden itself has to. */
  private sayBlocked(): void {
    const owner = this.parts.owner
    if (!owner) return
    const isShown = owner.pointOut(inNextStepsWay(this.farmNow(owner), this.parts.garden))
    owner.toast.show(isShown ? GARDEN_GATE_TEXT.inTheWay : GARDEN_GATE_TEXT.blocked)
  }

  /** The greyed "Aumentar" was tapped (it shook): the toast says what is missing, the Nível or the réis. */
  refused(): void {
    const owner = this.parts.owner
    const next = nextGardenStep(this.fence.garden)
    if (!owner || !next) return
    this.parts.audio.play(SOUND.denied)
    if (this.faceLevel < next.level) {
      owner.toast.show(GARDEN_GATE_TEXT.locked(next.level), GARDEN_GATE.icon)
      return
    }
    owner.hud.blinkCoinShort(GARDEN_GATE.pillBlinks)
    owner.toast.show(GARDEN_GATE_TEXT.missing(formatReis(next.price - owner.store.doc.wallet.reis)), COIN_ICON)
  }

  /** An out-of-bounds tap belongs to the nearest patch that can still grow. */
  distanceTo(cell: FieldOrigin): number {
    if (!nextGardenStep(this.fence.garden)) return Infinity
    const { u0, v0, u1, v1 } = gardenBounds(this.parts.origin, this.fence.garden)
    return Math.hypot(Math.max(0, u0 - cell.u, cell.u - u1 + 1), Math.max(0, v0 - cell.v, cell.v - v1 + 1))
  }

  /** Tilling outside the fence was refused: the sign nods with a glint, saying where the fence grows. */
  pulse(): void {
    if (this.showing || !nextGardenStep(this.fence.garden)) return
    this.nod()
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
    if (this.showing && !grew) {
      if (this.hop) this.hop.to = this.hop.from
      this.finish()
      this.parts.audio.play(SOUND.denied)
      this.sayBlocked()
    }
    this.fence.showAt(size)
  }

  // --- The sign's cues -----------------------------------------------------------------------------------------------

  private answerWhenSeen(): void {
    if (!this.popPending || !this.parts.owner || this.showing || !this.signOnScreen()?.inView) return
    this.popPending = false
    this.faceLevel = this.parts.owner.store.doc.progress.level
    this.parts.audio.play(SOUND.bubbles, GARDEN_GATE.opened.semitones)
    this.nod()
  }

  /** Until the sign is first tapped, while a step can be paid and afforded, it nods with a glint: something to tap. */
  private beckon(): void {
    const cue = this.growBubble()
    if (!cue || cue.empty || !this.beckoning || this.showing) return
    this.nod()
  }

  /** The sign squashes once, and a coin glint shows at the top of its board at the squash's end. */
  private nod(): void {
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

  // --- Paying ------------------------------------------------------------------------------------------------------

  private pay(step: GardenStep): void {
    const owner = this.parts.owner!
    const { audio } = this.parts
    const have = owner.store.doc.wallet.reis
    if (have < step.price) {
      // The purse ran short on the way (the bubble was greyed otherwise).
      this.refused()
      return
    }
    const from = this.fence.garden
    const to = { cols: step.cols, rows: step.rows }
    // The show owns the fence before the prediction grows the doc, so the store's change does not lay it at once.
    this.startShow(to)
    // The réis fall as the first coin leaves them.
    owner.hud.holdBalance()
    const outcome = owner.session.run({
      type: FARM_COMMAND.growGarden,
      garden: this.parts.garden ?? 'first',
      plots: step.plots,
    })
    if (outcome.refusal) {
      owner.hud.releaseBalance()
      this.showing = null
      this.catcher.disableInteractive()
      audio.play(SOUND.denied)
      if (outcome.refusal === FARM_REFUSAL.fenceBlocked) this.sayBlocked()
      if (outcome.refusal === FARM_REFUSAL.notEnoughMoney) owner.hud.blinkCoinShort(GARDEN_GATE.pillBlinks)
      return
    }
    this.playPaid(from, to, step)
  }

  /** The whole paid show, from the coins to the title (the action bubble already burst when it was chosen). */
  private playPaid(from: GardenSize, to: GardenSize, step: GardenStep): void {
    const owner = this.parts.owner!
    const { scene, audio } = this.parts
    // The coins land on a sign in view; from here only a drag by the player stops the view.
    owner.recentre()
    // 520 ms: coins arc from the balance to the sign, the réis count down.
    this.at(GARDEN_GATE.coinsAtMs, () => {
      const signOnScreen = () => this.parts.space.toScreen(this.fence.sign)
      let landed = 0
      owner.hud.releaseBalance()
      owner.hud.showChange(-step.price)
      owner.flying.fly(COIN_ICON, owner.hud.coinCentre(), signOnScreen, GARDEN_GATE.coins, () => {
        landed++
        if (!this.fenceMoves) {
          squashFeel(scene, this.fence.sign, {
            scaleX: 1,
            scaleY: GARDEN_GATE.signSquash.scaleY,
            ms: GARDEN_GATE.signSquash.ms,
          })
        }
        if (landed < GARDEN_GATE.coins) audio.playInRow(SOUND.coin)
        else audio.play(SOUND.buy)
      })
    })
    this.at(GARDEN_GATE.lookAtMs, () => {
      const side = movingSideMiddle(this.parts.origin, from, to)
      if (!owner.viewFollows()) return
      this.viewSent = true
      owner.lookAt(side.x, side.y, GARDEN_GATE.lookMs)
    })
    // 1400 ms: the sign hops and the gate creaks.
    this.at(GARDEN_GATE.signHopAtMs, () => {
      this.fenceMoves = true
      audio.play(SOUND.gate)
      // A row expansion moves the sign before the boards.
      if (to.rows === from.rows) this.hopSign()
    })
    this.playFence(from, to, GARDEN_GATE.boardsAtMs, step)
  }

  /** From the boards to the end: the fence moves, the farmers hop, the strip lights up, the title shows. */
  private playFence(from: GardenSize, to: GardenSize, boardsAtMs: number, step?: GardenStep): void {
    if (!this.showing) this.startShow(to)
    const aim = fenceHop(this.parts.origin, from, to, this.parts.player.position)
    this.fence.grow(to, boardsAtMs, () => {
      this.fenceClosed = true
      this.lightStrip(from, to)
      if (step) this.title(step)
      this.at(step ? GARDEN_GATE.titleHoldMs : GARDEN_GATE.flashMs, () => this.finish())
    })
    // The fence already blocks where it goes, as on the server: both land the farmer on the same free spot.
    const landing = aim && clearFenceLanding(this.parts.origin, to, aim, this.parts.collision())
    if (!landing) return
    const { x, y } = this.parts.player.position
    this.hop = { from: { x, y }, to: landing }
    this.at(boardsAtMs, () => this.hopFarmer(landing, to))
  }

  private startShow(to: GardenSize): void {
    this.beckoning = false
    this.fenceMoves = false
    this.fenceClosed = false
    this.showing = to
    this.catcher.setInteractive()
  }

  /** The show is over (or hurried): the fence and the farmer stand where they go; the sign may beckon again. */
  private finish(): void {
    for (const timer of this.timers) timer.remove(false)
    this.timers.length = 0
    for (const object of this.showObjects) object.destroy()
    this.showObjects.length = 0
    if (this.hop) {
      const { x, y } = this.hop.to
      this.hop = null
      this.parts.player.endLeap(x, y)
      this.parts.player.placeAt(x, y)
    }
    const to = this.showing
    this.showing = null
    this.catcher.disableInteractive()
    if (to) this.fence.showAt(to)
    // A player who dragged the view keeps it where they put it.
    if (this.guidesView) this.parts.owner!.recentre()
    this.parts.scene.time.delayedCall(
      CAMERA_RECENTRE_MS,
      () => (this.viewSent = this.showing !== null && this.viewSent),
    )
  }

  private hurry(): void {
    if (!this.showing || !this.fenceClosed) return
    const to = this.showing
    this.parts.scene.time.delayedCall(GARDEN_GATE.hurryMs, () => {
      if (this.showing === to) this.finish()
    })
  }

  private at(ms: number, run: () => void): void {
    this.timers.push(this.parts.scene.time.delayedCall(ms, run))
  }

  // --- The beats -----------------------------------------------------------------------------------------------------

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
    player.leapTo(landing.x, landing.y, FENCE_HOP, () => {
      this.hop = null
      player.face(origin.u + (to.cols + 2) / 2, origin.v + (to.rows + 2) / 2)
    })
  }

  /** The new strip of grass flashes light, over the light map so the night never greys it, and sparkles pop over it. */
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
        .setDepth(LIGHT_MAP_DEPTH + NIGHT_EFFECT_OVER_MAP)
        .setAlpha(GARDEN_GATE.flashAlpha)
      this.showObjects.push(flash)
      scene.tweens.add({ targets: flash, alpha: 0, duration: GARDEN_GATE.flashMs, ease: 'Quad.easeIn' })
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

  /** "Horta maior!" and the plots count, whole on the screen wherever the garden lies. */
  private title(step: GardenStep): void {
    const { scene, audio } = this.parts
    audio.play(SOUND.xpIn)
    const x = Math.round(scene.scale.width / 2)
    const y = Math.round(scene.scale.height * GARDEN_GATE.titleAtHeight)
    const line = (text: string, lineY: number, originY: number, scale: number) => {
      const label = scene.add
        .bitmapText(x, lineY, HUD_FONT_KEY, text)
        .setOrigin(0.5, originY)
        .setScrollFactor(0)
        .setScale(0)
        .setDepth(UI_DEPTH)
      this.showObjects.push(label)
      scene.tweens.add({ targets: label, scale, duration: FEEL.popMs * 2, ease: 'Back.easeOut' })
    }
    line(GARDEN_GATE_TEXT.bigger, y, 1, GARDEN_GATE.titleScale)
    line(GARDEN_GATE_TEXT.plots(step.plots), y + GARDEN_GATE.titleGap, 0, 1)
  }

  private destroy(): void {
    this.parts.scene.input.keyboard?.off(Phaser.Input.Keyboard.Events.ANY_KEY_DOWN, this.hurry, this)
    this.beckonTimer?.remove(false)
    for (const timer of this.timers) timer.remove(false)
    this.timers.length = 0
  }
}

/** The middle of the side that moves out, halfway between its old and new line (world px). */
function movingSideMiddle(origin: FieldOrigin, from: GardenSize, to: GardenSize): Vec2 {
  const before = fenceLines(origin, from)
  const after = fenceLines(origin, to)
  return after.u1 > before.u1
    ? tileToWorld((before.u1 + after.u1) / 2, (after.v0 + after.v1) / 2, vec2())
    : tileToWorld((after.u0 + after.u1) / 2, (before.v1 + after.v1) / 2, vec2())
}

/** The cells the garden gained (plots, not the margin). */
function newCells(origin: FieldOrigin, from: GardenSize, to: GardenSize): { u: number; v: number }[] {
  const cells: { u: number; v: number }[] = []
  const { u0, v0, u1, v1 } = gardenBounds(origin, to)
  for (let v = v0; v < v1; v++) {
    for (let u = u0; u < u1; u++) {
      if (!isCellInGarden(u, v, origin, from)) cells.push({ u, v })
    }
  }
  return cells
}
