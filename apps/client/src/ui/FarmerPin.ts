import type Phaser from 'phaser'
import { FARMER_HEAD_ABOVE_FOOT } from '../constants/character'
import { FARMER_PIN } from '../constants/ui'
import { EdgePin, type FreeBand } from './EdgePin'
import { paintHeadPortrait, type HeadCut } from './headPortrait'

const PIN_CUT: HeadCut = {
  key: FARMER_PIN.portraitKey,
  frame: FARMER_PIN.portraitFrame,
  radius: FARMER_PIN.portraitRadius,
  focusBelowHead: FARMER_PIN.portraitFocusBelowHead,
  headAboveFoot: FARMER_HEAD_ABOVE_FOOT,
}

/**
 * The farmer's pin (Lucas, 2026-12-10): while a pan leaves the farmer off the screen, the edge pin wears their head and
 * points at them; a tap glides the view back to the farmer. Farm, village, mine and trail alike.
 */
export class FarmerPin extends EdgePin {
  private portraitKey = ''

  constructor(
    scene: Phaser.Scene,
    private readonly farmer: Phaser.GameObjects.Sprite,
    freeBand: FreeBand,
    onTap: () => void,
  ) {
    super(scene, freeBand, onTap)
    // Hidden until the farmer's look is baked and the head painted from it.
    this.face.setAlpha(0)
  }

  /** The farmer's body on the screen: the pin shows once no pixel of them does, and points at their middle. */
  protected readTarget(scrollX: number, scrollY: number): void {
    const footX = this.farmer.x - scrollX
    const footY = this.farmer.y - scrollY
    this.setBox(
      this.target,
      footX - FARMER_PIN.bodyHalfWidth,
      footY - FARMER_HEAD_ABOVE_FOOT,
      footX + FARMER_PIN.bodyHalfWidth,
      footY,
    )
  }

  /** The head is cut from the farmer's own baked look (it loads after the scene starts, and changes with clothes). */
  protected override syncFace(): void {
    const key = this.farmer.texture.key
    if (key === this.portraitKey || !this.scene.textures.get(key).has(FARMER_PIN.portraitFrame)) return
    this.portraitKey = key
    // A packed look's frames are trimmed: the foot sits in the untrimmed frame (`realWidth`), which the stamp keeps.
    const frame = this.scene.textures.getFrame(key, FARMER_PIN.portraitFrame)
    paintHeadPortrait(
      this.scene,
      PIN_CUT,
      key,
      this.farmer.originX * frame.realWidth,
      this.farmer.originY * frame.realHeight,
    )
    this.face.setTexture(FARMER_PIN.portraitKey).setAlpha(1)
  }
}
