import { levelUnlocks, type LevelUnlock } from '@ff2/shared'
import Phaser from 'phaser'
import type { GameAudio } from '../../audio/GameAudio'
import { SOUND } from '../../constants/audio'
import { BUTTON_FONT_KEY, HUD_FONT_KEY } from '../../constants/entry'
import { HUD_SCENE } from '../../constants/entryArt'
import { MEDAL_NUMBER, XP_RING } from '../../constants/hud'
import { LEVEL_UP } from '../../constants/levelUp'
import { UI_DEPTH, VEIL } from '../../constants/ui'
import type { BagPanel } from '../BagPanel'
import type { FarmHud } from '../FarmHud'
import { paintRing } from '../hud/hudMath'
import { shakeFeel } from '../kit/feel'
import type { ScreenPoint } from '../kit/FlyingIcons'
import { Sparks } from '../kit/Sparks'
import { ContinueTap } from './ContinueTap'
import { SunRays } from './SunRays'
import { centreInkOn } from '../textInk'
import { shopUnlock, UnlockBadge } from './UnlockBadge'
import { clearOfCorner, fitUnlockStack, unlockRows } from './unlockRows'

const FULL_RING_KEY = 'nivel-anel-cheio'
const FULL_TURN = Math.PI * 2

/** The garden gate's sign, as the "Horta maior" tag sees it (#140). */
export interface LevelUpGarden {
  /** The sign's bubble on the screen (maybe past its edge) and whether it is in view, or undefined when hidden. */
  signOnScreen: () => (ScreenPoint & { inView: boolean }) | undefined
  /** The tag arrived (or shrank away): the sign shows the step's price. */
  levelOpened: () => void
}

/** What the level-up show reaches outside itself. */
export interface LevelUpStage {
  now: () => number
  hud: FarmHud
  bag: BagPanel
  audio: GameAudio
  /** The farmer's feet on the screen, and his hop. */
  farmerFeet: () => ScreenPoint
  hopFarmer: (look: typeof LEVEL_UP.hop) => void
  /** Stands the farmer over the veil (a depth) or back in the world (undefined). */
  raiseFarmer: (depth: number | undefined) => void
  /** The top of the buttons at the screen's bottom right (the microphone over the Bolsa): no tag lies on them. */
  cornerTop: () => number
  /** The garden gate, on a map that has one (made after the show, so asked for when needed). */
  garden: () => LevelUpGarden | undefined
  /** A sheet lies over the world: the farmer stays behind it instead of standing over its paper. */
  isFarmerCovered?: () => boolean
}

interface Gain {
  from: number
  to: number
  at: (level: number) => number
}

/** Even gains queued across a Brasília midnight keep the shop window each level opened in. */
function combine(previous: Gain | undefined, next: Gain): Gain {
  if (!previous) return next
  return {
    from: previous.from,
    to: next.to,
    at: (level) => (level <= previous.to ? previous.at(level) : next.at(level)),
  }
}

type Phase = 'idle' | 'showing' | 'ready' | 'leaving'

/**
 * A new Nível, as a moment (Lucas 2026-12-11, design A "girassol"; constants/levelUp.ts has the timeline). It waits
 * for the "+XP" to land in the ring (the server already decided the level), then the medal's stand-in flies to the
 * middle, the sunflower opens behind it, the number rolls, the unlocks pop out and go home, and the medal returns.
 * While it plays a catcher over the world takes every tap: only a new tap after the last reveal sends it home.
 */
export class LevelUpCelebration {
  private readonly catcher: Phaser.GameObjects.Zone
  private readonly veil: Phaser.GameObjects.Rectangle
  private readonly rays: SunRays
  private readonly ring: Phaser.GameObjects.Image
  private readonly number: Phaser.GameObjects.BitmapText
  private readonly numberShadow: Phaser.GameObjects.BitmapText
  private readonly medal: Phaser.GameObjects.Container
  private readonly title: Phaser.GameObjects.BitmapText
  private readonly sparks: Sparks
  private readonly feetSparks: Sparks
  private readonly badges: UnlockBadge[] = []
  private reducedMotion = false
  private phase: Phase = 'idle'
  private armed?: Gain
  private queued?: Gain
  private fallback?: Phaser.Time.TimerEvent
  private readonly prompt: Phaser.GameObjects.BitmapText
  private readonly tap = new ContinueTap()
  private shown:
    { to: number; unlocks: LevelUnlock[]; centre: ScreenPoint; slots: ScreenPoint[]; scale: number } | undefined

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly stage: LevelUpStage,
  ) {
    const depth = (layer: number) => UI_DEPTH + layer
    const { layer } = LEVEL_UP
    this.catcher = scene.add
      .zone(0, 0, scene.scale.width, scene.scale.height)
      .setOrigin(0, 0)
      .setScrollFactor(0)
      .setDepth(depth(layer.catcher))
      .on(
        Phaser.Input.Events.GAMEOBJECT_POINTER_DOWN,
        (pointer: Phaser.Input.Pointer, _x: number, _y: number, event: Phaser.Types.Input.EventData) => {
          event.stopPropagation()
          if (this.phase === 'ready') this.tap.down(pointer)
        },
      )
      .on(Phaser.Input.Events.GAMEOBJECT_POINTER_MOVE, (pointer: Phaser.Input.Pointer) => this.tap.move(pointer))
      .on(Phaser.Input.Events.GAMEOBJECT_POINTER_OUT, () => this.tap.cancel())
      .on(Phaser.Input.Events.GAMEOBJECT_POINTER_WHEEL, () => this.tap.cancel())
      .on(
        Phaser.Input.Events.GAMEOBJECT_POINTER_UP,
        (pointer: Phaser.Input.Pointer, _x: number, _y: number, event: Phaser.Types.Input.EventData) => {
          event.stopPropagation()
          if (this.tap.up(pointer) && !pointer.wasCanceled) this.leave()
        },
      )
    this.veil = scene.add
      .rectangle(0, 0, scene.scale.width, scene.scale.height, VEIL.colour, 1)
      .setOrigin(0, 0)
      .setScrollFactor(0)
      .setDepth(depth(layer.veil))
      .setAlpha(0)
      .setVisible(false)
    this.rays = new SunRays(scene, depth(layer.rays))
    this.ring = scene.add.image(0, 0, this.fullRingKey())
    const disc = scene.add.image(0, 0, HUD_SCENE.medal)
    this.numberShadow = scene.add
      .bitmapText(MEDAL_NUMBER.shadowOffset, MEDAL_NUMBER.shadowOffset, BUTTON_FONT_KEY, '')
      .setOrigin(0.5, 0.5)
      .setTint(MEDAL_NUMBER.shadowColour)
    this.number = scene.add.bitmapText(0, 0, BUTTON_FONT_KEY, '').setOrigin(0.5, 0.5)
    this.medal = scene.add
      .container(0, 0, [this.ring, disc, this.numberShadow, this.number])
      .setScrollFactor(0)
      .setDepth(depth(layer.medal))
      .setVisible(false)
    this.title = scene.add
      .bitmapText(0, 0, HUD_FONT_KEY, '')
      .setOrigin(0.5, 0.5)
      .setScrollFactor(0)
      .setDepth(depth(layer.number))
      .setVisible(false)
    this.prompt = scene.add
      .bitmapText(0, 0, HUD_FONT_KEY, 'Toque para continuar')
      .setOrigin(0.5, 1)
      .setScrollFactor(0)
      .setDepth(depth(layer.number))
      .setVisible(false)
    this.sparks = new Sparks(scene, LEVEL_UP.sparks, depth(layer.sparks), LEVEL_UP.sparkIcon)
    this.feetSparks = new Sparks(scene, LEVEL_UP.feetSparks, depth(layer.catcher) - 1, LEVEL_UP.feetSparkIcon)
    const resize = (size: Phaser.Structs.Size) => {
      this.veil.setSize(size.width, size.height)
      this.catcher.setSize(size.width, size.height)
      this.tap.cancel()
      if (this.phase === 'ready') this.ready()
    }
    scene.scale.on(Phaser.Scale.Events.RESIZE, resize)
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => scene.scale.off(Phaser.Scale.Events.RESIZE, resize))
  }

  /** The level shown now, or null (scripted checks). */
  get shownLevel(): number | null {
    return this.phase === 'idle' ? null : (this.shown?.to ?? null)
  }

  /** Whether a tap landed on the show (it takes every tap while it plays). */
  owns(gameObject: Phaser.GameObjects.GameObject): boolean {
    return this.phase !== 'idle' && gameObject === this.catcher
  }

  /**
   * The server raised the Nível: the show waits for the "+XP" to land in the ring (xpLanded), or starts by itself a
   * moment later if none flies in.
   */
  arm(from: number, to: number): void {
    // Read the server clock at the level change, not when the last XP or a queued show lands.
    const now = this.stage.now()
    this.armed = combine(this.armed, { from, to, at: () => now })
    this.fallback?.remove()
    this.fallback = this.scene.time.delayedCall(LEVEL_UP.fallbackMs, () => this.xpLanded())
  }

  /** XP landed in the ring: an armed level-up starts now. */
  xpLanded(): void {
    const next = this.armed
    if (!next) return
    this.armed = undefined
    this.fallback?.remove()
    if (this.phase !== 'idle') {
      this.queued = combine(this.queued, next)
      return
    }
    this.start(next)
  }

  private start({ from, to, at }: Gain): void {
    const unlocks = levelUnlocks(from, to, at)
    this.reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true
    unlocks.forEach((unlock, i) => (this.badges[i] ??= new UnlockBadge(this.scene)).show(unlock, this.reducedMotion))
    this.shown = { to, unlocks, ...this.unlockLayout(this.badges.slice(0, unlocks.length), to) }
    const { centre } = this.shown
    this.phase = 'showing'
    this.catcher.setInteractive()
    this.stage.audio.play(SOUND.levelUp)
    if (this.reducedMotion) {
      this.stage.hud.setMedalAway(true)
      this.veil.setAlpha(LEVEL_UP.veilAlpha).setVisible(true)
      this.setNumber(String(to))
      this.medal.setPosition(centre.x, centre.y).setScale(LEVEL_UP.medalScale).setVisible(true)
      this.ready()
      return
    }
    this.fadeVeil(LEVEL_UP.veilAlpha)
    this.flyMedalIn(from, to, centre)
    this.celebrateFarmer()
    unlocks.forEach((unlock, i) => this.popUnlock(unlock, i, centre))
  }

  /** The medal leaves the HUD and grows in the middle; the sunflower opens; the number rolls over. */
  private flyMedalIn(from: number, to: number, centre: ScreenPoint): void {
    const home = this.stage.hud.medalCentre()
    this.stage.hud.setMedalAway(true)
    this.setNumber(String(from))
    this.medal.setPosition(home.x, home.y).setScale(1).setVisible(true)
    this.scene.tweens.add({
      targets: this.medal,
      x: centre.x,
      y: centre.y,
      scale: LEVEL_UP.medalScale,
      duration: LEVEL_UP.flyInMs,
      ease: 'Back.easeOut',
      onComplete: () => this.medal.setPosition(Math.round(centre.x), Math.round(centre.y)),
    })
    this.rays.open(centre.x, centre.y)
    const texts = [this.number, this.numberShadow]
    this.scene.tweens.add({
      targets: texts,
      scaleY: 0,
      delay: LEVEL_UP.rollAtMs,
      duration: LEVEL_UP.rollSquashMs,
      ease: 'Quad.easeIn',
      onComplete: () => this.rollOver(to, centre),
    })
  }

  private rollOver(to: number, centre: ScreenPoint): void {
    const texts = [this.number, this.numberShadow]
    this.setNumber(String(to))
    this.scene.tweens.add({ targets: texts, scaleY: 1, duration: LEVEL_UP.rollPopMs, ease: 'Back.easeOut' })
    this.scene.tweens.add({
      targets: this.medal,
      scale: LEVEL_UP.medalScale * LEVEL_UP.rollSwell,
      duration: LEVEL_UP.rollSwellMs,
      yoyo: true,
      ease: 'Quad.easeOut',
    })
    shakeFeel(this.scene, [this.medal], LEVEL_UP.shake)
    const radius = (XP_RING.outerLine * LEVEL_UP.medalScale) / 2
    this.sparks.burst({
      ...centre,
      halfWidth: radius,
      halfHeight: radius,
      reach: LEVEL_UP.sparkReach,
      ms: LEVEL_UP.sparkMs,
      fromAngle: 0,
      toAngle: FULL_TURN,
    })
    this.showTitle(to, centre)
  }

  private showTitle(to: number, centre: ScreenPoint): void {
    this.title.setText(LEVEL_UP.title(to)).setScale(LEVEL_UP.titleScale)
    const width = this.title.width
    const height = this.title.height
    const medalHalf = (XP_RING.size * LEVEL_UP.medalScale) / 2
    const y = centre.y + medalHalf + LEVEL_UP.titleGap + height / 2
    // Its top left on a whole pixel: the face keeps all its glyph columns.
    this.title.setPosition(Math.round(centre.x - width / 2) + width / 2, Math.round(y - height / 2) + height / 2)
    if (this.reducedMotion || this.phase === 'ready') {
      this.title.setVisible(true)
      return
    }
    this.title.setScale(0).setVisible(true)
    this.scene.tweens.add({
      targets: this.title,
      scale: LEVEL_UP.titleScale,
      duration: LEVEL_UP.titlePopMs,
      onComplete: () => {
        if (!this.shown!.unlocks.length) this.ready()
      },
      ease: 'Back.easeOut',
    })
  }

  /** Down in the world the farmer hops, small stars flying from his feet. */
  private celebrateFarmer(): void {
    if (this.stage.isFarmerCovered?.()) return
    const feet = this.stage.farmerFeet()
    this.stage.raiseFarmer(UI_DEPTH + LEVEL_UP.layer.farmer)
    this.stage.hopFarmer(LEVEL_UP.hop)
    this.feetSparks.burst({
      ...feet,
      halfWidth: 0,
      halfHeight: 0,
      reach: LEVEL_UP.feetSparkReach,
      ms: LEVEL_UP.feetSparkMs,
      // Up and to the sides, out of the ground.
      fromAngle: Math.PI,
      toAngle: FULL_TURN,
    })
  }

  /** Each unlock pops out of the medal's middle to its place in the row, on a rising note. */
  private popUnlock(unlock: LevelUnlock, i: number, centre: ScreenPoint): void {
    const badge = this.badges[i]!
    const slot = this.shown!.slots[i]!
    badge.container.setPosition(centre.x, centre.y).setScale(0)
    this.scene.tweens.add({
      targets: badge.container,
      x: slot.x,
      y: slot.y,
      scale: this.shown!.scale,
      delay: LEVEL_UP.unlockFirstMs + i * LEVEL_UP.unlockEveryMs,
      duration: LEVEL_UP.unlockPopMs,
      ease: 'Back.easeOut',
      onStart: () => {
        if (!shopUnlock(unlock)) this.stage.audio.play(SOUND.confirm, LEVEL_UP.unlockSteps[i] ?? 0)
      },
      onComplete: () => {
        if (i === this.shown!.unlocks.length - 1) this.revealItems()
      },
    })
  }

  /** Wait until every badge is in place, so a late arrival cannot cover a reveal. */
  private revealItems(): void {
    const { waitMs, staggerMs } = LEVEL_UP.reveal
    const { unlocks } = this.shown!
    let remaining = unlocks.filter(shopUnlock).length
    if (!remaining) return this.ready()
    let delay = waitMs
    unlocks.forEach((unlock, i) => {
      if (!shopUnlock(unlock)) return
      this.badges[i]!.release(
        delay,
        () => this.stage.audio.play(SOUND.confirm, LEVEL_UP.unlockSteps[i] ?? 0),
        () => {
          if (--remaining === 0) this.ready()
        },
      )
      delay += staggerMs
    })
  }

  /** Reflow after the reveal as the viewport may have changed while the badges were flying. */
  private ready(): void {
    this.phase = 'ready'
    const { to, unlocks } = this.shown!
    const layout = this.unlockLayout(this.badges.slice(0, unlocks.length), to)
    this.shown = { to, unlocks, ...layout }
    const { centre, slots, scale } = layout
    this.medal.setPosition(centre.x, centre.y)
    this.rays.move(centre.x, centre.y)
    this.showTitle(to, centre)
    slots.forEach(({ x, y }, i) => this.badges[i]!.container.setPosition(x, y).setScale(scale))
    this.prompt.setPosition(centre.x, this.scene.scale.height - LEVEL_UP.unlockMargin).setVisible(true)
  }

  /** Every unlock flies home, the sunflower closes, the world comes back and the medal returns to the HUD. */
  private leave(): void {
    if (this.phase !== 'ready' || !this.shown) return
    this.prompt.setVisible(false)
    this.phase = 'leaving'
    if (this.reducedMotion) {
      this.shown.unlocks.forEach((unlock, i) => {
        this.badges[i]!.hide()
        if (unlock.kind === 'plot') this.stage.garden()?.levelOpened()
      })
      this.title.setVisible(false)
      this.veil.setVisible(false)
      this.medalHome()
      return
    }
    const count = this.shown.unlocks.length
    for (let i = 0; i < count; i++) this.sendHome(this.badges[i]!, i)
    this.scene.tweens.add({ targets: this.title, scale: 0, duration: LEVEL_UP.titlePopMs, ease: 'Quad.easeIn' })
    this.rays.close()
    this.fadeVeil(0, () => this.stage.raiseFarmer(undefined))
    this.scene.tweens.add({
      targets: this.medal,
      x: () => this.stage.hud.medalCentre().x,
      y: () => this.stage.hud.medalCentre().y,
      scale: 1,
      delay: LEVEL_UP.medalHomeDelayMs + count * LEVEL_UP.homeEveryMs,
      duration: LEVEL_UP.medalHomeMs,
      ease: 'Quad.easeIn',
      onComplete: () => this.medalHome(),
    })
  }

  private sendHome(badge: UnlockBadge, i: number): void {
    if (badge.home === 'place') {
      badge.fadeInPlace()
      return
    }
    if (badge.home === 'garden' && !this.stage.garden()?.signOnScreen()) {
      this.shrinkAway(badge, i)
      return
    }
    const homeGoing = badge.home === 'garden' && !this.stage.garden()?.signOnScreen()?.inView
    const from = { x: badge.container.x, y: badge.container.y }
    const initialScale = badge.container.scale
    const flight = { t: 0 }
    badge.dropName(LEVEL_UP.titlePopMs)
    this.scene.tweens.add({
      targets: flight,
      t: 1,
      // The garden lands last, so the eye ends on the sign (critic #140).
      delay: i * LEVEL_UP.homeEveryMs + (badge.home === 'garden' ? LEVEL_UP.gardenHomeLagMs : 0),
      duration: LEVEL_UP.homeMs,
      ease: 'Sine.easeIn',
      onUpdate: () => {
        const end = this.homeOf(badge)
        const lift = Math.sin(flight.t * Math.PI) * LEVEL_UP.homeArc
        badge.container
          .setPosition(
            Math.round(Phaser.Math.Linear(from.x, end.x, flight.t)),
            Math.round(Phaser.Math.Linear(from.y, end.y, flight.t) - lift),
          )
          .setScale(Phaser.Math.Linear(initialScale, homeGoing ? 0 : LEVEL_UP.homeEndScale, flight.t))
      },
      onComplete: () => this.landed(badge),
    })
  }

  /** The sign is hidden (the garden at its largest): the garden's tag shrinks away where it rests (#140). */
  private shrinkAway(badge: UnlockBadge, i: number): void {
    badge.dropName(LEVEL_UP.titlePopMs)
    this.scene.tweens.add({
      targets: badge.container,
      scale: 0,
      alpha: 0,
      delay: i * LEVEL_UP.homeEveryMs,
      duration: LEVEL_UP.homeMs,
      ease: 'Back.easeIn',
      onComplete: () => this.landed(badge),
    })
  }

  /** An unlock reached its home: the home answers. */
  private landed(badge: UnlockBadge): void {
    badge.hide()
    if (badge.home === 'bag') this.stage.bag.pulseButton()
    else if (badge.home === 'energy') this.stage.hud.pulseEnergy()
    else this.stage.garden()?.levelOpened()
    this.stage.audio.play(SOUND.xpIn)
  }

  private medalHome(): void {
    this.medal.setVisible(false)
    this.stage.hud.setMedalAway(false, this.reducedMotion ? undefined : LEVEL_UP.land)
    this.stage.audio.play(SOUND.tap)
    this.catcher.disableInteractive()
    this.phase = 'idle'
    const next = this.queued
    this.queued = undefined
    if (next) this.start(next)
  }

  private homeOf(badge: UnlockBadge): ScreenPoint {
    if (badge.home === 'bag') return this.stage.bag.buttonMouth()
    if (badge.home === 'energy') return this.stage.hud.energyCentre()
    const sign = this.stage.garden()?.signOnScreen()
    if (!sign) return { x: badge.container.x, y: badge.container.y }
    return sign.inView ? sign : this.towardsEdge(sign)
  }

  /**
   * The sign is off screen: the garden's tag heads for it and shrinks away where its line leaves the screen (like the
   * farmer pin), so it reads as going somewhere.
   */
  private towardsEdge(sign: ScreenPoint): ScreenPoint {
    const { width, height } = this.scene.scale
    const centre = this.shown!.centre
    const dx = sign.x - centre.x
    const dy = sign.y - centre.y
    const margin = LEVEL_UP.unlockIconHalf
    const reachX = dx === 0 ? Infinity : ((dx > 0 ? width - margin : margin) - centre.x) / dx
    const reachY = dy === 0 ? Infinity : ((dy > 0 ? height - margin : margin) - centre.y) / dy
    const t = Math.min(1, reachX, reachY)
    return { x: centre.x + dx * t, y: centre.y + dy * t }
  }

  /** Raise the medal to fit the last tag. Only shrink badges if the row stack still exceeds the screen. */
  private unlockLayout(badges: readonly UnlockBadge[], to: number) {
    const { width, height } = this.scene.scale
    const medalHalf = (XP_RING.size * LEVEL_UP.medalScale) / 2
    this.title.setText(LEVEL_UP.title(to)).setScale(LEVEL_UP.titleScale)
    const rowsTop = medalHalf + LEVEL_UP.titleGap + this.title.height + LEVEL_UP.unlockRowGap
    const room = width - LEVEL_UP.unlockMargin * 2
    const places = unlockRows(
      badges.map((badge) => badge.width),
      room,
      LEVEL_UP.unlockGap,
      LEVEL_UP.unlockSpacing,
    )
    const { unlockIconHalf, unlockRowStep, unlockSpacing: margin } = LEVEL_UP
    const rowsHeight = places.reduce(
      (max, { row }, i) => Math.max(max, unlockIconHalf + row * unlockRowStep + badges[i]!.belowCentre),
      0,
    )
    const { y, scale } = fitUnlockStack(
      height - this.prompt.height - LEVEL_UP.unlockMargin,
      height * LEVEL_UP.stageY,
      medalHalf + margin,
      rowsTop + margin,
      rowsHeight,
    )
    const centre = { x: Math.round(width / 2), y }
    const rests = places.map(({ x, row }) => ({
      x: centre.x + x,
      y: Math.round(centre.y + rowsTop + scale * (unlockIconHalf + row * unlockRowStep)),
      row,
    }))
    const shifts = clearOfCorner(
      rests.map(({ x, y: middle, row }, i) => ({
        x,
        row,
        bottom: middle + scale * badges[i]!.belowCentre,
        width: scale * badges[i]!.width,
      })),
      { x: this.stage.bag.buttonLeft, y: this.stage.cornerTop() },
      margin,
    )
    const slots = rests.map(({ x, y: middle }, i) => ({ x: x - shifts[i]!, y: middle }))
    return { centre, slots, scale }
  }

  private setNumber(text: string): void {
    this.number.setText(text)
    this.numberShadow.setText(text)
    // Inside the medal's container: the ink's middle on the disc's middle (0, 0), like the HUD medal.
    centreInkOn(this.number, 0, 0)
    centreInkOn(this.numberShadow, MEDAL_NUMBER.shadowOffset, MEDAL_NUMBER.shadowOffset)
  }

  private fadeVeil(alpha: number, onDone?: () => void): void {
    this.scene.tweens.killTweensOf(this.veil)
    this.veil.setVisible(true)
    this.scene.tweens.add({
      targets: this.veil,
      alpha,
      duration: LEVEL_UP.veilMs,
      onComplete: () => {
        this.veil.setVisible(alpha > 0)
        onDone?.()
      },
    })
  }

  /** The stand-in's ring, painted full once (the HUD's ring is mid-fill when the level turns). */
  private fullRingKey(): string {
    if (this.scene.textures.exists(FULL_RING_KEY)) return FULL_RING_KEY
    const canvas = this.scene.textures.createCanvas(FULL_RING_KEY, XP_RING.size, XP_RING.size)!
    const pixels = canvas.context.createImageData(XP_RING.size, XP_RING.size)
    paintRing(pixels.data, 1)
    canvas.context.putImageData(pixels, 0, 0)
    canvas.refresh()
    return FULL_RING_KEY
  }
}
