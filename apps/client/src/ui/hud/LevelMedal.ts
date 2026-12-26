import Phaser from 'phaser'
import { BUTTON_FONT_KEY } from '../../constants/entry'
import { HUD_SCENE } from '../../constants/entryArt'
import { FRIEND_PIP } from '../../constants/friends'
import { HUD_LAYER, MEDAL_NUMBER, MENU, MENU_LAYER, RESTED_RING, XP_RING } from '../../constants/hud'
import type { JarSound } from '../../constants/porchJar'
import { UI_DEPTH } from '../../constants/ui'
import { RingSitter } from '../../jar/RingSitter'
import { pressFeel, pulseFeel } from '../kit/feel'
import { Pip } from '../kit/Pip'
import { centreInkOn } from '../textInk'
import { Sparks } from '../kit/Sparks'
import { addScreenText } from '../paperSlice'
import { DropShadow } from './DropShadow'
import { paintRing, ringPoint, type RingFill } from './hudMath'

const FULL_RING: RingFill = { share: 1, rested: 1 }
const EMPTY_RING: RingFill = { share: 0, rested: 0 }
/** The middle of the ring's band, from its centre. */
const BAND_RADIUS = (XP_RING.bandFrom + XP_RING.bandTo) / 2

/**
 * The Nível medal: a wood disc with the number, and a gold ring around it that fills with the XP of the level. The XP a
 * harvest gives flies into the ring; the ring then fills to the new share. A new Nível fills the ring, flashes, swaps
 * the number and starts the new level's ring from empty. Rested XP (#143) is a lime stretch after the gold, up to where
 * the pool reaches, with one of the porch jar's creatures sitting at its end (#206); a doubled harvest's gold eats into
 * it. The ring is painted pixel by pixel (hudMath.ringPixel) only when what it shows changes.
 */
export class LevelMedal {
  private readonly ring: Phaser.GameObjects.Image
  private readonly disc: Phaser.GameObjects.Image
  private readonly number: Phaser.GameObjects.BitmapText
  private readonly numberShadow: Phaser.GameObjects.BitmapText
  private readonly shadow: DropShadow
  private readonly sparks: Sparks
  /** Red while a friend request waits for an answer (#165). */
  private readonly pip: Pip
  private readonly canvas: Phaser.Textures.CanvasTexture
  private readonly pixels: ImageData
  private readonly sitter: RingSitter
  private shown: RingFill = EMPTY_RING
  /** What the ring is on its way to show. */
  private target: RingFill
  private level: number
  private fill?: Phaser.Tweens.TweenChain | Phaser.Tweens.Tween
  /** A new Nível's ring is still closing or flashing: its number may not be swapped yet. */
  private levelling = false
  /** The menu hangs from it: its ring stays lit. */
  private raised = false
  /** Gone from the HUD while its stand-in celebrates a new Nível in the middle of the screen. */
  private away = false

  constructor(
    private readonly scene: Phaser.Scene,
    level: number,
    fill: RingFill,
    /** Whether the moon is up: a firefly sits by the ring rather than a butterfly. */
    night: boolean,
    on: {
      /** A tap on the medal (it opens the menu). */
      press: () => void
      play: (sounds: readonly JarSound[]) => void
    },
  ) {
    this.level = level
    this.target = fill
    // A scene that starts again paints its own ring: the old one went with the old scene's medal.
    if (scene.textures.exists(XP_RING.key)) scene.textures.remove(XP_RING.key)
    this.canvas = scene.textures.createCanvas(XP_RING.key, XP_RING.size, XP_RING.size)!
    this.pixels = this.canvas.context.createImageData(XP_RING.size, XP_RING.size)
    this.ring = scene.add
      .image(0, 0, XP_RING.key)
      .setScrollFactor(0)
      .setDepth(UI_DEPTH + HUD_LAYER.medal)
    this.disc = scene.add
      .image(0, 0, HUD_SCENE.medal)
      .setScrollFactor(0)
      .setDepth(UI_DEPTH + HUD_LAYER.medal)
    this.shadow = new DropShadow(scene, this.ring, HUD_LAYER.medalShadow)
    // The number pops from the middle of its ink, centred on the disc (placeNumber).
    this.numberShadow = addScreenText(scene, BUTTON_FONT_KEY, String(level))
      .setOrigin(0.5, 0.5)
      .setTint(MEDAL_NUMBER.shadowColour)
      .setDepth(UI_DEPTH + HUD_LAYER.medalNumber)
    this.number = addScreenText(scene, BUTTON_FONT_KEY, String(level))
      .setOrigin(0.5, 0.5)
      .setDepth(UI_DEPTH + HUD_LAYER.medalNumber)
    this.ring
      .setInteractive(
        new Phaser.Geom.Circle(XP_RING.size / 2, XP_RING.size / 2, XP_RING.outerLine),
        Phaser.Geom.Circle.Contains,
      )
      .on(Phaser.Input.Events.GAMEOBJECT_POINTER_DOWN, () => pressFeel(this.scene, this.parts()))
      .on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, on.press)
    this.sparks = new Sparks(scene, XP_RING.sparks, UI_DEPTH + HUD_LAYER.medalNumber, XP_RING.sparkIcon)
    this.pip = new Pip(scene, FRIEND_PIP, UI_DEPTH + HUD_LAYER.medalNumber)
    this.sitter = new RingSitter(scene, night, on.play)
    this.paint(fill)
  }

  /** The ring's width on screen (art px). */
  get size(): number {
    return XP_RING.size
  }

  /** Places the medal by its middle. */
  setCentre(x: number, y: number): void {
    this.ring.setPosition(x, y)
    this.disc.setPosition(x, y)
    this.shadow.follow()
    this.placeNumber()
    this.placePip()
    this.placeSitter()
  }

  /** The moon is up (or down again): fireflies rather than butterflies. */
  setNight(night: boolean): void {
    this.sitter.setNight(night)
  }

  /** Friend requests waiting: the red dot shows (bouncing in, then breathing) while there is one. */
  setRequests(waiting: number): void {
    if (waiting > 0) this.pip.show()
    else this.pip.hide()
    this.placePip()
  }

  centre(): { x: number; y: number } {
    return { x: this.ring.x, y: this.ring.y }
  }

  /** On the ring, where its lime ends now (its gold, without any): more of the bonus lands there and pushes it on. */
  limeEnd(): { x: number; y: number } {
    return ringPoint(this.centre(), this.shown.rested, BAND_RADIUS)
  }

  owns(gameObject: Phaser.GameObjects.GameObject): boolean {
    return gameObject === this.disc || gameObject === this.ring
  }

  /** The ring fills to `fill` of the level; a higher `level` first closes the ring and swaps the number. */
  show(level: number, fill: RingFill): void {
    this.stopFill()
    this.target = fill
    if (level === this.level) {
      this.fill = this.scene.tweens.add(this.fillTweenConfig(this.shown, fill))
      return
    }
    this.level = level
    this.levelling = true
    this.fill = this.scene.tweens.chain({
      tweens: [
        this.fillTweenConfig(this.shown, FULL_RING),
        {
          targets: { flash: 0 },
          flash: 1,
          duration: XP_RING.levelUpFlashMs,
          onStart: () => this.levelUp(),
          onComplete: () => this.finishLevelUp(),
        },
        this.fillTweenConfig(EMPTY_RING, fill),
      ],
    })
  }

  /**
   * Stops the ring where it is, to send it somewhere else. More XP may land while a new Nível's ring still closes or
   * flashes (plots harvested in a row): that level-up ends here, or its number would never be swapped.
   */
  private stopFill(): void {
    this.fill?.stop()
    if (this.levelling) this.finishLevelUp()
  }

  /** The new number is on, the flash is out and the new level's ring starts from empty. */
  private finishLevelUp(): void {
    this.levelling = false
    this.showNumber()
    this.lightRing()
    this.shown = EMPTY_RING
  }

  private showNumber(): void {
    for (const text of [this.number, this.numberShadow]) text.setText(String(this.level))
    this.placeNumber()
  }

  /**
   * The ring closed: it flashes bright gold, stars fly off its rim and the new number pops in (never hidden). While the
   * medal is away (the level-up's stand-in shows all that), it only takes the new number.
   */
  private levelUp(): void {
    this.showNumber()
    // The level-up's stand-in medal does the show; this one only takes its new number.
    if (this.away) return
    this.ring.setTintMode(Phaser.TintModes.ADD).setTint(XP_RING.levelUpFlash)
    const radius = XP_RING.outerLine
    this.sparks.burst({
      x: this.ring.x,
      y: this.ring.y,
      halfWidth: radius,
      halfHeight: radius,
      reach: XP_RING.sparkReach,
      ms: XP_RING.sparkMs,
      // Sideways and down: the screen's top edge is right above the medal.
      fromAngle: -Math.PI / 8,
      toAngle: Math.PI + Math.PI / 8,
    })
    const texts = [this.number, this.numberShadow]
    this.scene.tweens.killTweensOf(texts)
    for (const text of texts) text.setScale(XP_RING.numberPopScale)
    this.scene.tweens.add({ targets: texts, scale: 1, duration: XP_RING.numberPopMs, ease: 'Back.easeOut' })
  }

  /**
   * While the menu hangs from it the medal stands over the menu's dim, its ring lit (critique r1: the sheet reads as
   * coming out of it).
   */
  setRaised(raised: boolean): void {
    this.raised = raised
    const medal = raised ? MENU_LAYER.medal : HUD_LAYER.medal
    const number = raised ? MENU_LAYER.medalNumber : HUD_LAYER.medalNumber
    this.ring.setDepth(UI_DEPTH + medal)
    this.disc.setDepth(UI_DEPTH + medal)
    this.number.setDepth(UI_DEPTH + number)
    this.numberShadow.setDepth(UI_DEPTH + number)
    this.shadow.setLayer(raised ? MENU_LAYER.medalShadow : HUD_LAYER.medalShadow)
    this.pip.setDepth(UI_DEPTH + number)
    this.sitter.setRaised(raised)
    this.lightRing()
  }

  /** The ring's light at rest: lit under the menu, else its own colours. */
  private lightRing(): void {
    if (this.raised) this.ring.setTintMode(Phaser.TintModes.ADD).setTint(MENU.litRing)
    else this.ring.setTintMode(Phaser.TintModes.MULTIPLY).clearTint()
  }

  /**
   * Leaves the HUD (a new Nível's stand-in flies off with its look) or comes back, squashing into its place; then its
   * ring, full as the stand-in's was, runs down to the new level's XP.
   */
  setAway(away: boolean, land?: { scaleX: number; scaleY: number; ms: number }): void {
    this.away = away
    for (const part of this.parts()) part.setVisible(!away)
    this.shadow.setVisible(!away)
    this.placePip()
    this.sitter.setAway(away)
    if (away || !land) return
    const parts = this.parts()
    this.scene.tweens.killTweensOf(parts)
    for (const part of parts) part.setScale(1)
    // The squash goes down and back up before the ring moves.
    this.drain(land.ms * 2)
    this.scene.tweens.add({
      targets: parts,
      scaleX: land.scaleX,
      scaleY: land.scaleY,
      duration: land.ms,
      yoyo: true,
      ease: 'Quad.easeOut',
      onComplete: () => parts.forEach((part) => part.setScale(1)),
    })
  }

  /** The ring stands full, then runs down to what it is meant to show. */
  private drain(delay: number): void {
    this.stopFill()
    this.paint(FULL_RING)
    this.fill = this.scene.tweens.add({ ...this.fillTweenConfig(FULL_RING, this.target, XP_RING.drainMs), delay })
  }

  /** XP landed: the medal swells. */
  pulse(): void {
    pulseFeel(this.scene, this.parts())
  }

  private parts(): (Phaser.GameObjects.Image | Phaser.GameObjects.BitmapText)[] {
    return [this.ring, this.disc, this.number, this.numberShadow]
  }

  /** The rested lime grows to `rested` over `ms`: more of the bonus has landed, beside the one sitting at its end. */
  growRested(rested: number, ms: number = RESTED_RING.growMs): void {
    this.stopFill()
    this.target = { share: this.target.share, rested }
    this.fill = this.scene.tweens.add(this.fillTweenConfig(this.shown, this.target, ms))
    this.sitter.stir()
  }

  private fillTweenConfig(
    from: RingFill,
    to: RingFill,
    duration: number = XP_RING.fillMs,
  ): Phaser.Types.Tweens.TweenBuilderConfig {
    // Gold and lime move on one clock: a tween of both would paint between the two, with the lime shrunk for a moment.
    const way = { gone: 0 }
    const { Linear } = Phaser.Math
    return {
      targets: way,
      gone: 1,
      duration,
      ease: 'Quad.easeOut',
      onUpdate: () =>
        this.paint({
          share: Linear(from.share, to.share, way.gone),
          rested: Linear(from.rested, to.rested, way.gone),
        }),
      onComplete: () => this.paint(to),
    }
  }

  /**
   * The number is centred on the disc with its top left on a whole pixel (a half-pixel origin drops glyph columns): its
   * middle moves by half a pixel when its size is odd.
   */
  private placeNumber(): void {
    centreInkOn(this.number, this.disc.x, this.disc.y)
    const offset = MEDAL_NUMBER.shadowOffset
    centreInkOn(this.numberShadow, this.disc.x + offset, this.disc.y + offset)
  }

  private placePip(): void {
    this.pip.setPosition(this.disc.x + FRIEND_PIP.offsetX, this.disc.y + FRIEND_PIP.offsetY, 1, !this.away)
  }

  private placeSitter(): void {
    this.sitter.follow(this.centre(), this.shown, this.target)
  }

  private paint(fill: RingFill): void {
    this.shown = { share: fill.share, rested: Math.max(fill.share, fill.rested) }
    paintRing(this.pixels.data, this.shown.share, this.shown.rested)
    this.canvas.context.putImageData(this.pixels, 0, 0)
    this.canvas.refresh()
    this.placeSitter()
  }
}
