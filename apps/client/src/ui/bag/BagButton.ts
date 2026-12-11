import Phaser from 'phaser'
import { ICONS_KEY } from '../../constants/entry'
import { HUD_SCENE } from '../../constants/entryArt'
import { BAG, BAG_BUTTON, BAG_LAYER, BAG_TAB_ICON, UI_DEPTH } from '../../constants/ui'
import { DropShadow } from '../hud/DropShadow'
import { iconFrame } from '../icons'

/**
 * The Bolsa button (critique 04): the Nível medal's wood disc at the bottom right with the bag on it. Wood is what is
 * touched. It squashes when pressed, hops when something lands in the bag, and wears a green pip on its rim until the
 * bag is opened after something new came in.
 */
export class BagButton {
  private readonly disc: Phaser.GameObjects.Image
  private readonly shadow: DropShadow
  private readonly icon: Phaser.GameObjects.Image
  private readonly pip: Phaser.GameObjects.Image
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
    ensurePipTexture(scene)
    this.pip = scene.add
      .image(0, 0, BAG_BUTTON.pip.key)
      .setScrollFactor(0)
      .setDepth(UI_DEPTH + BAG_LAYER.pip)
      .setVisible(false)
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

  /** The disc's right edge and top at rest (the sheet rises from there). */
  get corner(): { right: number; top: number } {
    return { right: this.rest.x + this.disc.width / 2, top: this.rest.y - this.disc.height / 2 }
  }

  /** Puts the disc in the screen's bottom right corner. */
  layout(): void {
    const half = this.disc.width / 2
    this.rest = {
      x: Math.round(this.scene.scale.width - BAG.margin - half),
      y: Math.round(this.scene.scale.height - BAG.margin - half),
    }
    this.place(0)
  }

  /** Something landed in the bag: the button hops, and (when it is news) the pip says so until the bag is opened. */
  hop(news = true): void {
    if (news && !this.pip.visible) this.bouncePip()
    if (news) this.pip.setVisible(true)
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

  private bouncePip(): void {
    const { scale, ms } = BAG_BUTTON.pip.bounce
    this.scene.tweens.killTweensOf(this.pip)
    this.pip.setScale(0)
    this.scene.tweens.add({
      targets: this.pip,
      scale: { from: 0, to: 1 },
      duration: ms,
      ease: 'Back.easeOut',
      easeParams: [scale],
    })
  }

  /** The bag was opened: nothing is new any more. */
  seen(): void {
    this.pip.setVisible(false)
  }

  private squash(): void {
    const { scaleX, scaleY, ms } = BAG_BUTTON.squash
    const parts = [this.disc, this.icon]
    this.scene.tweens.killTweensOf(parts)
    for (const part of parts) part.setScale(1)
    this.scene.tweens.add({ targets: parts, scaleX, scaleY, duration: ms, yoyo: true, ease: 'Quad.easeOut' })
  }

  private place(lift: number): void {
    const { x } = this.rest
    const y = Math.round(this.rest.y - lift)
    this.disc.setPosition(x, y)
    this.shadow.follow()
    this.icon.setPosition(x, y)
    this.pip.setPosition(x + BAG_BUTTON.pip.offsetX, y + BAG_BUTTON.pip.offsetY)
  }
}

/** A small green disc with a dark rim and a light dot at its upper left, drawn once pixel by pixel. */
function ensurePipTexture(scene: Phaser.Scene): void {
  const { key, size, colours } = BAG_BUTTON.pip
  if (scene.textures.exists(key)) return
  const g = scene.make.graphics({}, false)
  const r = size / 2
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const d = Math.hypot(x + 0.5 - r, y + 0.5 - r)
      if (d > r) continue
      g.fillStyle(d > r - 1 ? colours.rim : colours.fill).fillRect(x, y, 1, 1)
    }
  }
  g.fillStyle(colours.light).fillRect(Math.floor(r) - 2, Math.floor(r) - 2, 2, 1)
  g.generateTexture(key, size, size)
  g.destroy()
}
