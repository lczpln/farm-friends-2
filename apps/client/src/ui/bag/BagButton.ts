import { DESKTOP_HUD_MARGIN, isDesktopLayout } from '../../constants/render'
import Phaser from 'phaser'
import { ICONS_KEY } from '../../constants/entry'
import { HUD_SCENE } from '../../constants/entryArt'
import { BAG_FULL_SHAKE } from '../../constants/interaction'
import { BAG, BAG_BUTTON, BAG_LAYER, BAG_TAB_ICON, UI_DEPTH } from '../../constants/ui'
import { DropShadow } from '../hud/DropShadow'
import { iconFrame } from '../icons'
import { Pip } from '../kit/Pip'

/**
 * The Bolsa button (critique 04): the Nível medal's wood disc at the bottom right with the bag on it. Wood is what is
 * touched. It squashes when pressed, hops when something lands in the bag, and wears a green pip on its rim until the
 * bag is opened after something new came in. When a full bag refuses something it shakes, as a refused bubble does
 * (#410); no mark stays on it, since a pip on the button reads as news (Lucas).
 */
export class BagButton {
  private readonly disc: Phaser.GameObjects.Image
  private readonly shadow: DropShadow
  private readonly icon: Phaser.GameObjects.Image
  private readonly pip: Pip
  /** The disc's resting top left (the hop moves it and comes back here). */
  private rest = { x: 0, y: 0 }

  constructor(
    private readonly scene: Phaser.Scene,
    onPress: () => void,
  ) {
    this.disc = scene.add
      .image(0, 0, HUD_SCENE.medal)
      .setScrollFactor(0)
      .setDepth(UI_DEPTH + BAG_LAYER.button)
    this.shadow = new DropShadow(scene, this.disc, BAG_LAYER.buttonShadow)
    this.icon = scene.add
      .image(0, 0, ICONS_KEY, iconFrame(scene, BAG_TAB_ICON.bag))
      .setScrollFactor(0)
      .setDepth(UI_DEPTH + BAG_LAYER.buttonIcon)
    this.pip = new Pip(scene, BAG_BUTTON.pip, UI_DEPTH + BAG_LAYER.pip)
    this.disc
      .setInteractive()
      .on(Phaser.Input.Events.GAMEOBJECT_POINTER_DOWN, () => this.squash())
      .on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, onPress)
  }

  owns(gameObject: Phaser.GameObjects.GameObject): boolean {
    return gameObject === this.disc
  }

  get centre(): { x: number; y: number } {
    return { ...this.rest }
  }

  /** The disc's sides and top at rest (the sheet rises from there). */
  get corner(): { left: number; right: number; top: number } {
    const half = this.disc.width / 2
    return { left: this.rest.x - half, right: this.rest.x + half, top: this.rest.y - this.disc.height / 2 }
  }

  /** Puts the disc in the screen's bottom right corner. */
  layout(): void {
    const half = this.disc.width / 2
    const margin = isDesktopLayout(this.scene.scale.width) ? DESKTOP_HUD_MARGIN : BAG.margin
    this.rest = {
      x: Math.round(this.scene.scale.width - margin - half),
      y: Math.round(this.scene.scale.height - margin - half),
    }
    this.place(0)
  }

  /** Something landed in the bag: the button hops, and (when it is news) the pip says so until the bag is opened. */
  hop(news = true, reducedMotion = false): void {
    if (news) this.pip.show(1, !reducedMotion)
    if (reducedMotion) return
    const lift = { y: 0 }
    this.scene.tweens.add({
      targets: lift,
      y: BAG_BUTTON.hop,
      duration: BAG_BUTTON.hopMs,
      yoyo: true,
      ease: 'Quad.easeOut',
      onUpdate: () => this.place(lift.y),
      onComplete: () => this.place(0),
    })
    this.stretch()
  }

  /** Taking something in, the bag stretches up and narrows, then springs back past its shape (critic, PR 89 r3). */
  private stretch(): void {
    const { scaleX, scaleY, inMs, backMs } = BAG_BUTTON.receive
    const parts = [this.disc, this.icon]
    this.scene.tweens.killTweensOf(parts)
    for (const part of parts) part.setScale(1)
    this.scene.tweens.chain({
      targets: parts,
      tweens: [
        { scaleX, scaleY, duration: inMs, ease: 'Quad.easeOut', onUpdate: () => this.shadow.follow() },
        { scaleX: 1, scaleY: 1, duration: backMs, ease: 'Back.easeOut', onUpdate: () => this.shadow.follow() },
      ],
    })
  }

  /** Where a thing flying into the bag goes in: the mouth, just above the middle. */
  get mouth(): { x: number; y: number } {
    return { x: this.rest.x, y: this.rest.y - BAG_BUTTON.mouthAbove }
  }

  /** Something did not fit (#410): the button shakes sideways like a refused bubble and settles back. */
  refuseFull(): void {
    const { px, swings, ms } = BAG_FULL_SHAKE
    const swing = { t: 0 }
    this.scene.tweens.add({
      targets: swing,
      t: 1,
      duration: ms,
      // A sine that fades out: whole px, so the pixel art stays on its grid.
      onUpdate: () => this.place(0, Math.round(Math.sin(swing.t * Math.PI * 2 * swings) * px * (1 - swing.t))),
      onComplete: () => this.place(0),
    })
  }

  /** The bag was opened: nothing is new any more. */
  seen(): void {
    this.pip.hide()
  }

  private squash(): void {
    const { scaleX, scaleY, ms } = BAG_BUTTON.squash
    const parts = [this.disc, this.icon]
    this.scene.tweens.killTweensOf(parts)
    for (const part of parts) part.setScale(1)
    this.scene.tweens.add({ targets: parts, scaleX, scaleY, duration: ms, yoyo: true, ease: 'Quad.easeOut' })
  }

  private place(lift: number, shift = 0): void {
    const x = this.rest.x + shift
    const y = Math.round(this.rest.y - lift)
    this.disc.setPosition(x, y)
    this.shadow.follow()
    this.icon.setPosition(x, y)
    this.pip.setPosition(x + BAG_BUTTON.pip.offsetX, y + BAG_BUTTON.pip.offsetY)
  }
}
