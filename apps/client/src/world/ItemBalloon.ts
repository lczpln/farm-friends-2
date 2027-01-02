import type Phaser from 'phaser'
import { ICONS_KEY } from '../constants/entry'
import { GATE_STALL } from '../constants/gateStall'
import { ITEM_BALLOON } from '../constants/itemBalloon'
import { iconFrame } from '../ui/icons'
import { SignBalloon } from './SignBalloon'
import { smallIcon } from './smallIcon'

// The 32px stall cloud has a flat paper centre around its 12px coin. Keep its edge and tail intact.
const CLOUD = GATE_STALL.balloon

/** The thought over a place that made something: the cloud with the item that waits in it. */
export class ItemBalloon extends SignBalloon {
  private item?: Phaser.GameObjects.Image

  constructor(
    private readonly world: Phaser.Scene,
    reduced: boolean,
    rest: () => { x: number; y: number },
  ) {
    super(world, CLOUD.icon, reduced ? { ...CLOUD, bob: 0 } : CLOUD, rest)
  }

  /** Whether a finger at this world point means the balloon. */
  isTappedAt(x: number, y: number): boolean {
    return this.isUp && this.isAt(x, y, CLOUD.tapPadPx)
  }

  setItem(itemId: string): void {
    const { world } = this
    const texture = smallIcon(world, itemId, GATE_STALL.goodsShrink, ITEM_BALLOON.keyPrefix)
    if (this.item) {
      this.item.setTexture(texture)
      return
    }
    // Cover the coin with the cloud's own paper.
    const frame = iconFrame(world, CLOUD.icon)
    const { width, height } = world.textures.getFrame(ICONS_KEY, frame)
    const { x, y, side } = ITEM_BALLOON.emblem
    const ink = world.textures.getPixel(x, y - side / 2 - 1, ICONS_KEY, frame)!.color
    const paper = world.add.rectangle(x - width * CLOUD.tip.x, y - height * CLOUD.tip.y, side, side, ink)
    this.item = world.add.image(paper.x, paper.y, texture)
    this.addContents([paper, this.item])
  }
}
