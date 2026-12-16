import Phaser from 'phaser'
import { BUTTON_FONT_KEY } from '../../constants/entry'
import { HUD_SCENE } from '../../constants/entryArt'
import { FRIEND_PIP } from '../../constants/friends'
import { HUD_LAYER, MEDAL_NUMBER, MENU, MENU_LAYER, XP_RING } from '../../constants/hud'
import { UI_DEPTH } from '../../constants/ui'
import { pressFeel, pulseFeel } from '../kit/feel'
import { Pip } from '../kit/Pip'
import { Sparks } from '../kit/Sparks'
import { addScreenText } from '../paperSlice'
import { DropShadow } from './DropShadow'
import { paintRing } from './hudMath'

/**
 * The Nível medal: a wood disc with the number, and a gold ring around it that fills with the XP of the level. The XP a
 * harvest gives flies into the ring; the ring then fills to the new share. A new Nível fills the ring, flashes, swaps
 * the number and starts the new level's ring from empty. The ring is painted pixel by pixel (hudMath.ringPixel) only
 * when its share changes.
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
  private shown = 0
  private level: number
  private fill?: Phaser.Tweens.TweenChain | Phaser.Tweens.Tween
  /** Gone from the HUD while its stand-in celebrates a new Nível in the middle of the screen. */
  private away = false

  constructor(
    private readonly scene: Phaser.Scene,
    level: number,
    share: number,
    /** A tap on the medal (it opens the menu). */
    onPress: () => void,
  ) {
    this.level = level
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
    // The number pops from its middle, so it is placed by its centre on whole pixels (even sizes: see placeNumber).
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
      .on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, onPress)
    this.sparks = new Sparks(scene, XP_RING.sparks, UI_DEPTH + HUD_LAYER.medalNumber, XP_RING.sparkIcon)
    this.pip = new Pip(scene, FRIEND_PIP, UI_DEPTH + HUD_LAYER.medalNumber)
    this.paint(share)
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

  owns(gameObject: Phaser.GameObjects.GameObject): boolean {
    return gameObject === this.disc || gameObject === this.ring
  }

  /** The ring fills to `share` of the level; a higher `level` first closes the ring and swaps the number. */
  show(level: number, share: number): void {
    this.fill?.stop()
    if (level === this.level) {
      this.fill = this.tweenShare(this.shown, share)
      return
    }
    this.level = level
    this.fill = this.scene.tweens.chain({
      tweens: [
        this.shareTweenConfig(this.shown, 1),
        {
          targets: { flash: 0 },
          flash: 1,
          duration: XP_RING.levelUpFlashMs,
          onStart: () => this.levelUp(level),
          onComplete: () => this.ring.setTintMode(Phaser.TintModes.MULTIPLY).clearTint(),
        },
        this.shareTweenConfig(0, share),
      ],
    })
  }

  /**
   * The ring closed: it flashes bright gold, stars fly off its rim and the new number pops in (never hidden). While the
   * medal is away (the level-up's stand-in shows all that), it only takes the new number.
   */
  private levelUp(level: number): void {
    for (const text of [this.number, this.numberShadow]) text.setText(String(level))
    this.placeNumber()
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
   * coming out of it). A level-up flash, which tints the ring too, clears this light; it is rare while the menu is open.
   */
  setRaised(raised: boolean): void {
    const medal = raised ? MENU_LAYER.medal : HUD_LAYER.medal
    const number = raised ? MENU_LAYER.medalNumber : HUD_LAYER.medalNumber
    this.ring.setDepth(UI_DEPTH + medal)
    this.disc.setDepth(UI_DEPTH + medal)
    this.number.setDepth(UI_DEPTH + number)
    this.numberShadow.setDepth(UI_DEPTH + number)
    this.shadow.setLayer(raised ? MENU_LAYER.medalShadow : HUD_LAYER.medalShadow)
    this.pip.setDepth(UI_DEPTH + number)
    if (raised) this.ring.setTintMode(Phaser.TintModes.ADD).setTint(MENU.litRing)
    else this.ring.setTintMode(Phaser.TintModes.MULTIPLY).clearTint()
  }

  /** Leaves the HUD (a new Nível's stand-in flies off with its look) or comes back, squashing into its place. */
  setAway(away: boolean, land?: { scaleX: number; scaleY: number; ms: number }): void {
    this.away = away
    for (const part of this.parts()) part.setVisible(!away)
    this.shadow.setVisible(!away)
    this.placePip()
    if (away || !land) return
    const parts = this.parts()
    this.scene.tweens.killTweensOf(parts)
    for (const part of parts) part.setScale(1)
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

  /** XP landed: the medal swells. */
  pulse(): void {
    pulseFeel(this.scene, this.parts())
  }

  private parts(): (Phaser.GameObjects.Image | Phaser.GameObjects.BitmapText)[] {
    return [this.ring, this.disc, this.number, this.numberShadow]
  }

  private tweenShare(from: number, to: number): Phaser.Tweens.Tween {
    return this.scene.tweens.add(this.shareTweenConfig(from, to))
  }

  private shareTweenConfig(from: number, to: number): Phaser.Types.Tweens.TweenBuilderConfig {
    const value = { share: from }
    return {
      targets: value,
      share: to,
      duration: XP_RING.fillMs,
      ease: 'Quad.easeOut',
      onUpdate: () => this.paint(value.share),
      onComplete: () => this.paint(to),
    }
  }

  /**
   * The number is centred on the disc with its top left on a whole pixel (a half-pixel origin drops glyph columns): its
   * middle moves by half a pixel when its size is odd.
   */
  private placeNumber(): void {
    const x = Math.round(this.disc.x - this.number.width / 2) + this.number.width / 2
    const y = Math.round(this.disc.y - this.number.height / 2) + this.number.height / 2
    this.number.setPosition(x, y)
    this.numberShadow.setPosition(x + MEDAL_NUMBER.shadowOffset, y + MEDAL_NUMBER.shadowOffset)
  }

  private placePip(): void {
    this.pip.setPosition(this.disc.x + FRIEND_PIP.offsetX, this.disc.y + FRIEND_PIP.offsetY, 1, !this.away)
  }

  private paint(share: number): void {
    this.shown = share
    paintRing(this.pixels.data, share)
    this.canvas.context.putImageData(this.pixels, 0, 0)
    this.canvas.refresh()
  }
}
