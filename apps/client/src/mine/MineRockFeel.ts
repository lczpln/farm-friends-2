import { tileToWorld, vec2, type Vec2, type WildSpot } from '@ff2/shared'
import Phaser from 'phaser'
import { EFFECT } from '../constants/effects'
import { ICONS_KEY } from '../constants/entry'
import { MINE_HIT_FEEL, ORE_HOP_FEEL, WEAK_PICKAXE_FEEL } from '../constants/mine'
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
   * A pickaxe too weak for the rock (#182): it jolts a hair away from the farmer while the pickaxe bounces back, then
   * settles, with a few chips where the blow glanced off. No flash: nothing was broken.
   */
  glanced(image: Phaser.GameObjects.Image, spot: WildSpot, farmer: Vec2): void {
    const feel = WEAK_PICKAXE_FEEL
    const restX = tileToWorld(spot.position.x, spot.position.y, this.foot).x
    this.scene.tweens.killTweensOf(image)
    const away = spot.position.x - spot.position.y >= farmer.x - farmer.y ? 1 : -1
    image.setX(restX + away * feel.joltPx)
    this.scene.time.delayedCall(feel.bounceMs, () => image.setX(restX))
    const dx = farmer.x - spot.position.x
    const dy = farmer.y - spot.position.y
    const tiles = MINE_HIT_FEEL.chipsTowardTiles / (Math.hypot(dx, dy) || 1)
    this.effects.playAtPoint(EFFECT.stoneChips, spot.position.x + dx * tiles, spot.position.y + dy * tiles)
  }

  /**
   * The ore of a broken rock: one lump hops out of the gravel in an arc, away from the farmer, swelling and back; then
   * `landed` gets where it lies (world px) and its scale; a cream rim and a glint keep it readable on the dark floor and the lump is gone, to fly on as the Bolsa's icon.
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
    const frame = iconFrame(this.scene, itemId)
    const depth = depthOfFoot(Math.max(from.y, to.y)) + OVER
    // A cream rim (copies offset round it, filled cream) so the dark lump reads on the dark floor (critic r1).
    const rim = RIM_OFFSETS.map(([dx, dy]) =>
      this.scene.add
        .image(from.x, from.y, ICONS_KEY, frame)
        .setOrigin(0.5, 0.8)
        .setTintMode(Phaser.TintModes.FILL)
        .setTint(feel.rimColour)
        .setDepth(depth)
        .setData(RIM_OFFSET_KEY, [dx * feel.rimPx, dy * feel.rimPx]),
    )
    const lump = this.scene.add
      .image(from.x, from.y, ICONS_KEY, frame)
      .setOrigin(0.5, 0.8)
      .setDepth(depth + OVER)
    const hop = { t: 0 }
    let glinted = false
    this.scene.tweens.add({
      targets: hop,
      t: 1,
      duration: feel.hopMs,
      ease: 'Linear',
      onUpdate: () => {
        const arc = Math.sin(hop.t * Math.PI)
        const x = Math.round(from.x + (to.x - from.x) * hop.t)
        const y = Math.round(from.y + (to.y - from.y) * hop.t - arc * feel.hopPx)
        const scale = feel.lumpScale * (1 + (feel.swellScale - 1) * arc)
        lump.setPosition(x, y).setScale(scale)
        for (const copy of rim) {
          const [dx, dy] = copy.getData(RIM_OFFSET_KEY) as [number, number]
          copy.setPosition(x + dx, y + dy).setScale(scale)
        }
        // At the top of the hop it glints.
        if (!glinted && hop.t >= 0.5) {
          glinted = true
          lump.setTintMode(Phaser.TintModes.FILL).setTint(MINE_HIT_FEEL.flashColour)
          this.scene.time.delayedCall(feel.glintMs, () => lump.setTintMode(Phaser.TintModes.MULTIPLY).clearTint())
        }
      },
      onComplete: () => {
        landed(vec2(lump.x, lump.y), feel.lumpScale)
        lump.destroy()
        for (const copy of rim) copy.destroy()
      },
    })
  }
}

/** The rim's copies: one step out on each side. */
const RIM_OFFSETS: readonly (readonly [number, number])[] = [
  [-1, 0],
  [1, 0],
  [0, -1],
  [0, 1],
]
const RIM_OFFSET_KEY = 'rimOffset'
