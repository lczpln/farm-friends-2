import { tileToWorld, vec2, type Vec2, type WildSpot } from '@ff2/shared'
import Phaser from 'phaser'
import { EFFECT } from '../constants/effects'
import { ICONS_KEY } from '../constants/entry'
import { MINE_HIT_FEEL, ORE_HOP_FEEL } from '../constants/mine'
import type { WorkEffects } from '../farm/WorkEffects'
import { iconFrame } from '../ui/icons'
import { depthOfFoot } from '../world/depth'

/** The ore lump draws just over the gravel it hops out of. */
const OVER = 0.5

/**
 * What a pickaxe blow does to a mine rock on screen (#181 mockup). The farm's rock look does the burst and the stones
 * (WildEffects); this adds the mine's own beats: the white flash and jolt of the strike held through the hit-stop, and
 * the ore lump that hops out of the gravel before it flies to the Bolsa.
 */
export class MineRockFeel {
  private readonly foot = vec2()

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly effects: WorkEffects,
  ) {}

  /**
   * The strike: the rock flashes white, jolts away from the farmer and holds there through the hit-stop, then springs
   * back as the chips fly on the side the blow came from.
   */
  struck(image: Phaser.GameObjects.Image, spot: WildSpot, farmer: Vec2): void {
    const feel = MINE_HIT_FEEL
    const restX = tileToWorld(spot.position.x, spot.position.y, this.foot).x
    this.scene.tweens.killTweensOf(image)
    const away = spot.position.x - spot.position.y >= farmer.x - farmer.y ? 1 : -1
    image.setX(restX + away * feel.joltPx)
    image.setTintMode(Phaser.TintModes.FILL).setTint(feel.flashColour)
    this.scene.time.delayedCall(feel.flashMs, () => image.setTintMode(Phaser.TintModes.MULTIPLY).clearTint())
    this.scene.time.delayedCall(feel.holdMs, () => {
      image.setX(restX)
      const dx = farmer.x - spot.position.x
      const dy = farmer.y - spot.position.y
      const length = Math.hypot(dx, dy) || 1
      const tiles = feel.chipsTowardTiles / length
      this.effects.playAtPoint(EFFECT.stoneChips, spot.position.x + dx * tiles, spot.position.y + dy * tiles)
    })
  }

  /**
   * The ore of a broken rock: one lump hops out of the gravel in an arc, away from the farmer, swelling and back; then
   * `landed` gets where it lies (world px) and its scale and the lump is gone, to fly on as the Bolsa's icon.
   */
  oreHops(itemId: string, spot: WildSpot, farmer: Vec2, landed: (at: Vec2, scale: number) => void): void {
    const feel = ORE_HOP_FEEL
    const angle = Math.atan2(spot.position.y - farmer.y, spot.position.x - farmer.x)
    const from = tileToWorld(spot.position.x, spot.position.y, vec2())
    const to = tileToWorld(
      spot.position.x + Math.cos(angle) * feel.reachTiles,
      spot.position.y + Math.sin(angle) * feel.reachTiles,
      vec2(),
    )
    const lump = this.scene.add
      .image(from.x, from.y, ICONS_KEY, iconFrame(this.scene, itemId))
      .setOrigin(0.5, 0.8)
      .setDepth(depthOfFoot(Math.max(from.y, to.y)) + OVER)
    const hop = { t: 0 }
    this.scene.tweens.add({
      targets: hop,
      t: 1,
      duration: feel.hopMs,
      ease: 'Linear',
      onUpdate: () => {
        const arc = Math.sin(hop.t * Math.PI)
        lump.setPosition(
          Math.round(from.x + (to.x - from.x) * hop.t),
          Math.round(from.y + (to.y - from.y) * hop.t - arc * feel.hopPx),
        )
        lump.setScale(feel.lumpScale * (1 + (feel.swellScale - 1) * arc))
      },
      onComplete: () => {
        landed(vec2(lump.x, lump.y), feel.lumpScale)
        lump.destroy()
      },
    })
  }
}
