import type { DishId } from '@ff2/shared'
import Phaser from 'phaser'
import { CHARACTER_CYCLE, type CharacterCycle } from '../constants/character'
import {
  inHandIcon,
  MEAL_HAND,
  MEAL_PUFF,
  MEAL_PUFFS_AT,
  MEAL_SHOW,
  MEAL_SPECKS,
  WARE,
  wareOf,
  type Ware,
} from '../constants/meals'
import type { DollPoint } from '../entities/Paperdoll'
import { prefersReducedMotion } from '../ui/kit/feel'
import { puffsTexture } from '../world/RisingPuffs'
import { smallIcon } from '../world/smallIcon'
import { drawnRows, foodColours, withBite } from './mealPixels'

/** Whoever eats, the farmer or another player as drawn. */
export interface Eater {
  readonly sprite: Phaser.GameObjects.Sprite
  /** A point of the frame on show, and of a frame of a cycle (world px). */
  pointOf(name: string): DollPoint | undefined
  pointOfCycle(cycle: CharacterCycle, index: number, name: string): DollPoint | undefined
  /** Whether they are still drawn at it. */
  isEating(): boolean
}

const BITTEN_SUFFIX = ':mordida'

/** A small picture's pixels as they were drawn. */
function pixelsOf(scene: Phaser.Scene, key: string): { pixels: Uint8ClampedArray; side: number } {
  const canvas = scene.textures.get(key).getSourceImage() as HTMLCanvasElement
  const { data } = canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height)
  return { pixels: data, side: canvas.width }
}

/** The dish's small picture with a bite taken, drawn once per game. */
function bittenIcon(scene: Phaser.Scene, key: string): string {
  const bitten = key + BITTEN_SUFFIX
  if (scene.textures.exists(bitten)) return bitten
  const { pixels, side } = pixelsOf(scene, key)
  const canvas = scene.textures.createCanvas(bitten, side, side)!
  const picture = canvas.getContext().createImageData(side, side)
  picture.data.set(withBite(pixels, side))
  canvas.getContext().putImageData(picture, 0, 0)
  canvas.refresh()
  return bitten
}

/**
 * The dish in the hands of who eats it (Lucas 2026-12-29), in step with their cycle `comer`: tossed up, caught and, at
 * the bite, gone. What the hand holds shows the bite and leaves crumbs; out of a bowl, a plate or a jar only the food
 * goes, up into the mouth, and what it was served in stays whole and then goes in a puff (critic: nobody bites the bowl,
 * nor does it shrink to a crumb).
 */
export class EatenDish {
  private readonly image: Phaser.GameObjects.Image
  private readonly ware: Ware
  private readonly colours: readonly number[]
  private readonly key: string
  /** How tall the food and its dish are drawn, the picture's empty rows left out (px of the picture). */
  private readonly tall: number
  private readonly isStill = prefersReducedMotion()
  private hasStarted = false
  private isBitten = false

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly eater: Eater,
    dish: DishId,
  ) {
    this.ware = wareOf(dish)
    this.key = smallIcon(scene, inHandIcon(dish), MEAL_SHOW.shrink, MEAL_SHOW.keyPrefix)
    const { pixels, side } = pixelsOf(scene, this.key)
    this.colours = foodColours(pixels, side, this.ware)
    const { top, bottom } = drawnRows(pixels, side)
    this.tall = bottom + 1 - top
    this.image = scene.add
      .image(0, 0, this.key)
      .setOrigin(0.5, (bottom + 1) / side)
      .setVisible(false)
    const tween = scene.tweens.addCounter({
      from: 0,
      to: MEAL_SHOW.ms,
      duration: MEAL_SHOW.ms,
      onUpdate: (counter) => {
        if (!this.show(counter.getValue() ?? 0)) tween.remove()
      },
      onComplete: () => this.image.destroy(),
    })
  }

  /** Draws it as it is `ms` after the start; false once there is nothing left to show. */
  private show(ms: number): boolean {
    const { eater, image } = this
    const isEating = eater.isEating()
    // Another player is drawn at it a moment after it is told.
    if (!isEating && !this.hasStarted) return true
    this.hasStarted = true
    const goneMs = MEAL_SHOW.biteMs + (this.ware === WARE.hand ? MEAL_SHOW.bittenMs : MEAL_SHOW.emptyMs)
    if (ms >= MEAL_SHOW.biteMs && !this.isBitten) this.bite()
    if (!isEating || ms >= goneMs) {
      if (isEating) this.leave()
      image.destroy()
      return false
    }
    const foot = this.footAt(ms)
    if (!foot) return true
    const { sprite } = eater
    image
      .setVisible(sprite.visible)
      .setDepth(sprite.depth + 1)
      .setPosition(Math.round(sprite.x), Math.round(foot))
      .setScale(sprite.scaleX, sprite.scaleY)
    return true
  }

  /** Where the dish's foot is on the screen's height (world px). */
  private footAt(ms: number): number | undefined {
    const { tossMs, tossFrame, catchMs, catchFrame, biteMs, risePx, belowHandsPx } = MEAL_SHOW
    const { eater } = this
    const by = eater.sprite.scaleY
    if (ms >= tossMs && ms < catchMs && !this.isStill) {
      const from = eater.pointOfCycle(CHARACTER_CYCLE.eat, tossFrame, MEAL_HAND)
      const to = eater.pointOfCycle(CHARACTER_CYCLE.eat, catchFrame, MEAL_HAND)
      if (!from || !to) return undefined
      const t = (ms - tossMs) / (catchMs - tossMs)
      return Phaser.Math.Linear(from.y, to.y + belowHandsPx * by, t) - 4 * t * (1 - t) * risePx * by
    }
    const hand = eater.pointOf(MEAL_HAND)
    return hand && (ms < biteMs ? hand.y + belowHandsPx * by : this.bittenFoot(hand.y, by))
  }

  /** At the bite its top is at the mouth, never over the eyes, however tall it is. */
  private bittenFoot(handsY: number, by: number): number {
    const { mouthOverHandsPx, biteOverMouthPx, servedUnderMouthPx, belowHandsPx } = MEAL_SHOW
    const top = handsY + (this.ware === WARE.hand ? -biteOverMouthPx : servedUnderMouthPx) * by - mouthOverHandsPx * by
    return this.ware === WARE.hand ? top + this.tall * by : Math.max(handsY + belowHandsPx * by, top + this.tall * by)
  }

  private bite(): void {
    this.isBitten = true
    if (this.ware === WARE.hand) {
      this.image.setTexture(bittenIcon(this.scene, this.key))
      this.dropCrumbs()
    } else this.foodGoesUp()
  }

  /** The end of it: the last crumbs of what the hand held, small puffs where the bowl, the plate or the jar was. */
  private leave(): void {
    if (this.ware === WARE.hand) return this.dropCrumbs()
    if (this.isStill) return
    MEAL_PUFFS_AT.forEach((at) => this.puffAway(at))
  }

  private puffAway({ x: fromX, y: fromY, outPx }: (typeof MEAL_PUFFS_AT)[number]): void {
    const { frame, mouth, frames, frameMs, alpha } = MEAL_PUFF
    const { sprite } = this.eater
    const { scaleX, scaleY } = sprite
    const x = this.image.x + fromX * scaleX
    const middle = this.image.y - (this.tall * scaleY) / 2
    const puff = this.scene.add
      .image(x, middle + fromY * scaleY, puffsTexture(this.scene, MEAL_PUFF), 0)
      .setOrigin(mouth.x / frame.width, mouth.y / frame.height)
      .setScale(scaleX, scaleY)
      .setDepth(sprite.depth + 2)
      .setAlpha(alpha)
    this.scene.tweens.addCounter({
      from: 0,
      to: 1,
      duration: frames * frameMs,
      onUpdate: (counter) => {
        const t = counter.getValue() ?? 0
        puff.setFrame(Math.min(frames - 1, Math.floor(t * frames))).setX(Math.round(x + outPx * scaleX * t))
      },
      onComplete: () => puff.destroy(),
    })
  }

  /** Bits of the food go up from the dish into the mouth. */
  private foodGoesUp(): void {
    const { hopPx, ms, everyMs } = MEAL_SPECKS.toMouth
    const { Between, Linear } = Phaser.Math
    const hand = this.eater.pointOf(MEAL_HAND)
    if (!hand) return
    const { scaleY: by } = this.eater.sprite
    const { x, displayWidth: width } = this.image
    const mouth = hand.y - MEAL_SHOW.mouthOverHandsPx * by
    const food = this.bittenFoot(hand.y, by) - (this.tall * by) / 2
    this.specks((i) => {
      const [startX, hop] = [x + Between(-width / 3, width / 3), Between(...hopPx) * by]
      return {
        delay: i * everyMs,
        duration: Between(...ms),
        at: (t) => [Linear(startX, x, t * t), Linear(food, mouth, t) - Math.sin(t * Math.PI) * hop],
      }
    })
  }

  private dropCrumbs(): void {
    const { outPx, upPx, fallPx, ms } = MEAL_SPECKS.crumbs
    const { Between } = Phaser.Math
    const { x, y, displayHeight: height } = this.image
    this.specks((i) => {
      const [out, up, fall] = [Between(...outPx), Between(...upPx), Between(...fallPx)]
      const side = i % 2 ? 1 : -1
      return {
        delay: 0,
        duration: Between(...ms),
        at: (t) => [x + side * out * t, y - height / 2 - Math.sin(t * Math.PI) * up + t * t * fall],
      }
    })
  }

  private specks(
    fly: (i: number) => { delay: number; duration: number; at: (t: number) => readonly [number, number] },
  ): void {
    if (this.isStill || this.colours.length === 0) return
    const { count, sizePx } = MEAL_SPECKS
    for (let i = 0; i < count; i++) {
      const { at, delay, duration } = fly(i)
      const size = Phaser.Math.Between(...sizePx) * this.eater.sprite.scaleX
      const speck = this.scene.add
        .rectangle(0, 0, size, size, Phaser.Utils.Array.GetRandom([...this.colours]))
        .setDepth(this.eater.sprite.depth + 2)
        .setVisible(false)
      const run = { t: 0 }
      this.scene.tweens.add({
        targets: run,
        t: 1,
        delay,
        duration,
        onUpdate: () => {
          const [x, y] = at(run.t)
          speck.setPosition(Math.round(x), Math.round(y)).setVisible(true)
        },
        onComplete: () => speck.destroy(),
      })
    }
  }
}
