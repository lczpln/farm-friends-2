import { STALL, type StallGoods } from '@ff2/shared'
import type Phaser from 'phaser'
import { PIECES_ATLAS_KEY } from '../constants/assets'
import { GATE_STALL } from '../constants/gateStall'
import { prefersReducedMotion } from '../ui/kit/feel'
import { hangOnPiece, type Hung } from '../world/hangOnPiece'
import { smallIcon } from '../world/smallIcon'

/** An image on the stall, and how it hangs there. */
interface Part {
  image: Phaser.GameObjects.Image
  hung: Hung
}

interface Slot {
  itemId: string
  parts: Part[]
}

/** The scene's lists of what stands on the map (what is far off the view is not drawn). */
export interface StallLists {
  added(image: Phaser.GameObjects.Image): void
  removed(image: Phaser.GameObjects.Image): void
}

/**
 * What a stall on the trail shows to everybody (#756): the sign on its counter, ABERTO while something is for sale, its
 * lamp lit then, and each slot's item in its little crate. Both change before the eyes of who is there.
 */
export class StallFigure {
  private readonly sign: Part
  private readonly slots: (Slot | undefined)[] = Array.from({ length: STALL.slots }, () => undefined)
  private open = false
  private turning?: Phaser.Tweens.Tween
  private readonly lamp: Part
  private putOut?: () => void

  constructor(
    private readonly scene: Phaser.Scene,
    readonly image: Phaser.GameObjects.Image,
    private readonly lists: StallLists,
    private readonly light: (lamp: Phaser.GameObjects.Image) => () => void,
    goods: readonly StallGoods[],
  ) {
    this.open = goods.length > 0
    this.sign = this.hang(scene.add.image(0, 0, PIECES_ATLAS_KEY, this.signFrame), GATE_STALL.sign, 1)
    this.lamp = this.hang(scene.add.image(0, 0, PIECES_ATLAS_KEY, GATE_STALL.pieces.lamp), GATE_STALL.lamp, 2)
    this.lightLamp()
    this.fill(goods, false)
  }

  /** Whether its sign says ABERTO (scripted checks). */
  get isOpen(): boolean {
    return this.open
  }

  show(goods: readonly StallGoods[]): void {
    this.fill(goods, !prefersReducedMotion())
    const open = goods.length > 0
    if (open === this.open) return
    this.open = open
    this.turnSign()
    this.lightLamp()
  }

  private lightLamp(): void {
    this.putOut?.()
    this.putOut = this.open ? this.light(this.lamp.image) : undefined
  }

  private get signFrame(): string {
    return this.open ? GATE_STALL.pieces.open : GATE_STALL.pieces.closed
  }

  /** The board swings round on its nail: it narrows to its edge, and widens again with the other side out. */
  private turnSign(): void {
    const { image, hung } = this.sign
    this.turning?.stop()
    if (prefersReducedMotion()) {
      image.setFrame(this.signFrame)
      return
    }
    const { ms, hopPx } = GATE_STALL.turn
    this.turning = this.scene.tweens.addCounter({
      from: -1,
      to: 1,
      duration: ms,
      ease: 'Sine.easeInOut',
      onUpdate: (tween) => {
        const side = tween.getValue() ?? 1
        if (side >= 0) image.setFrame(this.signFrame)
        hung.scaleX = Math.max(0.05, Math.abs(side))
        hung.y = GATE_STALL.sign.y - Math.round((1 - Math.abs(side)) * hopPx)
      },
      onComplete: () => {
        hung.scaleX = 1
        hung.y = GATE_STALL.sign.y
      },
    })
  }

  private fill(goods: readonly StallGoods[], animate: boolean): void {
    this.slots.forEach((shown, index) => {
      const itemId = goods.find(({ slot }) => slot === index)?.itemId
      if (shown?.itemId === itemId) return
      if (shown) this.empty(shown, animate)
      this.slots[index] = itemId === undefined ? undefined : this.stock(itemId, index, animate)
    })
  }

  private stock(itemId: string, index: number, animate: boolean): Slot {
    const { goods, goodsShrink, goodsKeyPrefix, pieces, pop } = GATE_STALL
    const at = (from: { x: number; y: number }) => ({
      x: Math.round(from.x + goods.step.x * index),
      y: Math.round(from.y + goods.step.y * index),
    })
    const { scene } = this
    // The slots stand one before the other, left to right: each item is over the crate behind it.
    const item = scene.add.image(0, 0, smallIcon(scene, itemId, goodsShrink, goodsKeyPrefix))
    const crate = scene.add.image(0, 0, PIECES_ATLAS_KEY, pieces.crate)
    const parts = [this.hang(item, at(goods.item), 3 + index * 2), this.hang(crate, at(goods.crate), 4 + index * 2)]
    if (animate) {
      for (const { hung } of parts) hung.scaleX = hung.scaleY = 0
      scene.tweens.add({
        targets: parts.map(({ hung }) => hung),
        scaleX: 1,
        scaleY: 1,
        duration: pop.inMs,
        ease: 'Back.easeOut',
      })
    }
    return { itemId, parts }
  }

  private empty({ parts }: Slot, animate: boolean): void {
    const remove = () => {
      for (const { image } of parts) {
        this.lists.removed(image)
        image.destroy()
      }
    }
    if (!animate) return remove()
    this.scene.tweens.add({
      targets: parts.map(({ hung }) => hung),
      scaleX: 0,
      scaleY: 0,
      duration: GATE_STALL.pop.outMs,
      ease: 'Quad.easeIn',
      onComplete: remove,
    })
  }

  private hang(image: Phaser.GameObjects.Image, at: { x: number; y: number }, step: number): Part {
    const hung = hangOnPiece(this.image, image, { ...at, over: step * GATE_STALL.overStep })
    this.lists.added(image)
    return { image, hung }
  }
}
