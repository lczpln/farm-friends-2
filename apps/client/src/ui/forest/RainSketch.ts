import { atDensity as px, type Vec2 } from '@ff2/shared'
import Phaser from 'phaser'
import { PIECES_ATLAS_KEY } from '../../constants/assets'
import { SOUND } from '../../constants/audio'
import { SIGNATURE_FONT_KEY } from '../../constants/entry'
import { FOREST_VISITOR_KEY, SKETCH, SKETCH_WORDS } from '../../constants/rainSketch'
import { BAG_LAYER, LABEL_FONT_KEY, UI_DEPTH } from '../../constants/ui'
import { CharacterSheets } from '../../entities/characterSheets'
import type { SheetContent } from '../bag/BagSheet'
import { addIcon } from '../icons'
import { prefersReducedMotion } from '../kit/feel'
import { fitsDrawing, holdsDrawing, SKETCH_NEXT, SKETCH_TARGET, type SketchPage } from './sketchSteps'

const { centre, icons, item, planet, hole, sprout, hintY } = SKETCH

/** The back of the sign's paper. Even the seed and watering can here are only drawings. */
export class RainSketch implements SheetContent {
  private readonly paper: Phaser.GameObjects.Container
  private readonly still = prefersReducedMotion()
  private held?: Vec2
  private moving?: Phaser.GameObjects.Image
  private flying = false

  constructor(
    private readonly scene: Phaser.Scene,
    private page: SketchPage,
    private readonly play: (id: string) => void,
    private readonly finish: () => void,
  ) {
    this.paper = scene.add
      .container()
      .setScrollFactor(0)
      .setDepth(UI_DEPTH + BAG_LAYER.icon)
    this.draw()
  }

  layout(left: number, top: number, alpha: number): void {
    this.paper.setPosition(left, top).setAlpha(alpha)
  }

  onPointerDown(x: number, y: number): void {
    if (this.flying || !holdsDrawing(this.page, { x, y })) return
    this.held = { x, y }
    if (this.moving) {
      this.scene.tweens.killTweensOf(this.moving)
      this.moving.setPosition(item.x, item.y)
    }
  }

  onPointerMove(x: number, y: number): void {
    if (this.held) this.moving?.setPosition(Math.round(x), Math.round(y))
  }

  onPointerCancel(): void {
    if (!this.held) return
    this.held = undefined
    if (this.moving) this.hover(this.moving.setPosition(item.x, item.y))
  }

  onTap(x: number, y: number): void {
    if (!this.held || !fitsDrawing(this.page, this.held, { x, y })) return this.onPointerCancel()
    this.held = undefined
    const page = this.page
    if (page === 'bloom') {
      this.play(SOUND.quill)
      this.page = 'seed'
      return this.draw()
    }
    const land = () => {
      this.flying = false
      this.page = SKETCH_NEXT[page]
      this.play(page === 'seed' ? SOUND.treePlant : page === 'can' ? SOUND.drawWater : SOUND.windChime)
      if (page === 'drop') this.finish()
      this.draw()
    }
    if (this.still) return land()
    this.flying = true
    this.scene.tweens.add({
      targets: this.moving,
      ...(page === 'can' ? SKETCH.pour : SKETCH_TARGET[page]),
      angle: page === 'can' ? 55 : 0,
      scale: page === 'can' ? 1.5 : 1,
      duration: SKETCH.flightMs,
      ease: 'Quad.easeInOut',
      onComplete: () => (page === 'can' ? this.pour(land) : land()),
    })
  }

  private pour(land: () => void): void {
    this.scene.tweens.add({
      targets: this.icon(icons.drop, centre, SKETCH.pour.y + px(4), 1),
      y: sprout.y + px(7),
      scale: 0.4,
      duration: SKETCH.pourMs,
      ease: 'Quad.easeIn',
      onComplete: land,
    })
  }

  private draw(): void {
    this.clear()
    const [question, hint] = SKETCH_WORDS[this.page]
    this.words(question, SKETCH.titleY)
    this.words(hint, hintY, SKETCH.hint)
    if (this.page === 'bloom') return this.bloom()
    if (this.page === 'drop') {
      this.stars()
      this.icon(icons.moon, planet.x, planet.y, 3).setTint(SKETCH.dry)
      this.grow(this.piece('arvore_nova', centre, px(103), 0.84))
    } else {
      this.icon(icons.hand, SKETCH.smudge.x, SKETCH.smudge.y, 1).setAlpha(SKETCH.oldInk)
      this.icon(icons.cloud, centre, px(41), 2)
      if (this.page === 'seed') {
        this.icon(icons.can, centre, px(71), 2).setFlipY(true).setAngle(-18)
        this.piece('arvore-cova', hole.x, hole.y + px(6), 3)
      } else this.grow(this.piece('arvore-broto', sprout.x, sprout.y + px(11), 3))
    }
    this.moving = this.icon(icons[this.page], item.x, item.y, this.page === 'drop' ? 3 : 2)
    this.moving.setFlipY(this.page === 'drop')
    this.hover(this.moving)
  }

  private bloom(): void {
    this.stars()
    this.icon(icons.moon, centre, px(98), 5).setTint(SKETCH.wet)
    this.grow(this.piece('arvore_nova', centre - px(7), px(81), 0.84))
    this.icon(icons.cloud, centre, px(32), 2)
    this.rain()
    const { signatureAt, stamp } = SKETCH
    const signature = this.scene.add.bitmapText(signatureAt.x, signatureAt.y, SIGNATURE_FONT_KEY, SKETCH.signature)
    this.paper.add(signature.setOrigin(0.5).setAngle(-8))
    const hand = this.icon(icons.hand, stamp.x, stamp.y, 1)
    if (!this.still)
      this.scene.tweens.add({
        targets: hand.setAlpha(0).setScale(1.35),
        delay: SKETCH.growthMs,
        duration: SKETCH.flashMs,
        scale: 1,
        alpha: 1,
        ease: 'Back.easeOut',
      })
    this.icon(icons.replay, px(28), hintY, 1)
    // This is the visitor's self-portrait on paper. ForestVisitor owns the independent encounter in the woods.
    const portrait = this.scene.add.container(px(74), px(66))
    this.paper.add(portrait)
    void CharacterSheets.of(this.scene)
      .acquire(this.scene, [FOREST_VISITOR_KEY])
      .then((release) => {
        if (!portrait.active) return release()
        portrait.once('destroy', release)
        portrait.add(this.scene.add.image(0, 0, FOREST_VISITOR_KEY, 'idle-down 0').setScale(2))
      })
      .catch(() => undefined)
  }

  private rain(): void {
    for (const [i, dx] of [-10, 3, 11, -3].entries()) {
      const drop = this.icon(icons.drop, centre + px(dx), px(42), 0.75)
      if (this.still) drop.setY(px(44 + (i % 2) * 3))
      else
        this.scene.tweens.add({
          targets: drop,
          y: px(62),
          alpha: 0,
          duration: SKETCH.rainMs,
          delay: (i * SKETCH.rainMs) / 4,
          ease: 'Quad.easeIn',
          repeat: -1,
        })
    }
  }

  private stars(): void {
    SKETCH.stars.forEach(({ x, y }, i) => {
      const star = this.icon(icons.star, x, y, i % 2 === 0 ? 1 : 0.5)
      if (!this.still)
        this.scene.tweens.add({
          targets: star,
          alpha: 0.35,
          duration: SKETCH.hoverMs,
          delay: i * SKETCH.flashMs,
          yoyo: true,
          repeat: -1,
        })
    })
  }

  private words(text: string, y: number, colour: number = SKETCH.ink): Phaser.GameObjects.BitmapText {
    const label = this.scene.add.bitmapText(centre, y, LABEL_FONT_KEY, text).setCenterAlign().setOrigin(0.5)
    label.setTintMode(Phaser.TintModes.FILL).setTint(colour)
    this.paper.add(label)
    return label
  }

  private piece(frame: string, x: number, y: number, scale: number): Phaser.GameObjects.Image {
    const piece = this.scene.add.image(x, y, PIECES_ATLAS_KEY, frame).setOrigin(0.5, 1).setScale(scale)
    this.paper.add(piece)
    return piece
  }

  private icon(id: string, x: number, y: number, scale: number): Phaser.GameObjects.Image {
    const icon = addIcon(this.scene, x, y, id).setScale(scale)
    this.paper.add(icon)
    return icon
  }

  private grow(plant: Phaser.GameObjects.Image): void {
    if (this.still) return
    const scale = plant.scaleX
    this.scene.tweens.add({
      targets: plant.setScale(0),
      scale,
      duration: SKETCH.growthMs,
      ease: 'Back.easeOut',
    })
  }

  private hover(icon: Phaser.GameObjects.Image): void {
    if (this.still) return
    this.scene.tweens.add({
      targets: icon,
      y: icon.y - px(3),
      ease: 'Sine.easeInOut',
      duration: SKETCH.hoverMs,
      yoyo: true,
      repeat: -1,
    })
  }

  private clear(): void {
    this.moving = undefined
    this.scene.tweens.killTweensOf(this.paper.list)
    this.paper.removeAll(true)
  }

  destroy(): void {
    this.clear()
    this.paper.destroy()
  }
}
