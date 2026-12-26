import { atDensity } from '@ff2/shared'
import type Phaser from 'phaser'
import { PIECES_ATLAS_KEY } from '../constants/assets'
import { EFFECT } from '../constants/effects'
import { depthOfFoot } from '../world/depth'

const BUSH = 'arbusto'
const IMPACT = 'pilha_impacto-arbusto-'
const LEAF = EFFECT.leafGreen
const LEAVES = 14
const LEAF_FLIP_MS = 46
const REBOUND_MS = 160
const GROUND_MS = 250
const FALL_MS = 740
export const HIDE_AFTER_MS = FALL_MS + REBOUND_MS + GROUND_MS + 120

/** Play the authored clump motion, then tumble the farm's green leaf strip in the direction of impact. */
export class WerewolfBush {
  private readonly still: string
  private readonly leaves: Phaser.GameObjects.Image[]
  private readonly poses: number[] = []
  private readonly leafFrames: string[]
  private hit = -Infinity
  private heading = 1
  private entering = false

  constructor(
    scene: Phaser.Scene,
    private readonly plant: Phaser.GameObjects.Image,
  ) {
    const { x, y } = plant
    const depth = depthOfFoot(y)
    this.still = plant.frame.name
    const atlas = scene.textures.get(PIECES_ATLAS_KEY)
    let until = 0
    for (let i = 0; atlas.has(IMPACT + 'direita ' + i); i++) {
      const frame = atlas.get(IMPACT + 'direita ' + i)
      const { duration } = frame.customData as { duration: number }
      until += duration
      this.poses.push(until)
    }
    this.leafFrames = scene.textures.get(LEAF.key).getFrameNames()
    this.leaves = Array.from({ length: LEAVES }, () =>
      scene.add
        .image(x, y, LEAF.key, this.leafFrames[0])
        .setOrigin(...LEAF.origin)
        .setDepth(depth + 1)
        .setVisible(false),
    )
  }

  strike(at: number, heading: number, entering = false) {
    if ('anims' in this.plant) (this.plant as Phaser.GameObjects.Sprite).anims.pause()
    this.hit = at
    this.heading = heading
    this.entering = entering
  }

  destroy() {
    this.plant.setFrame(this.still)
    if ('anims' in this.plant) (this.plant as Phaser.GameObjects.Sprite).anims.resume()
    for (const leaf of this.leaves) leaf.destroy()
  }

  update(now: number) {
    if (this.hit === -Infinity) return
    const age = now - this.hit
    const pose = this.poses.findIndex((end) => age < end)
    const side = this.heading > 0 ? 'direita' : 'esquerda'
    const frame = pose < 0 ? BUSH : IMPACT + side + ' ' + pose
    if (frame !== this.plant.frame.name) this.plant.setFrame(frame)
    for (const [index, leaf] of this.leaves.entries()) {
      const elapsed = age - (index % 5) * 24 - 24
      const flight = FALL_MS - (index % 4) * 61
      const landed = elapsed - flight
      leaf.setVisible(elapsed >= 0 && landed < REBOUND_MS + GROUND_MS)
      if (!leaf.visible) continue
      const t = Math.min(1, elapsed / flight)
      const bounce = Math.max(0, Math.min(1, landed / REBOUND_MS))
      const spread = ((index * 17) % 41) - 20
      // The leading paw scatters leaves back onto the lane. A launch carries most of them forward.
      const backscatter = this.entering ? index % 2 === 0 : index % 4 === 0
      const distance = this.heading * (backscatter ? -1 : 1) * atDensity(9 + ((index * 11) % 21))
      const x =
        this.plant.x + spread + distance * (t * (2 - t) + 0.08 * bounce) + Math.sin(10 * t + index) * atDensity(2)
      const rise = atDensity(9 + ((index * 7) % 17))
      const y =
        this.plant.y -
        atDensity(12) +
        (atDensity(16) + (index % 9)) * t -
        4 * rise * t * (1 - t) -
        atDensity(2) * Math.sin(Math.PI * bounce)
      const phase = landed >= 0 ? 0 : (index + Math.floor(elapsed / LEAF_FLIP_MS)) % this.leafFrames.length
      leaf.setFrame(this.leafFrames[phase]!).setPosition(Math.round(x), Math.round(y))
    }
    if (age > HIDE_AFTER_MS) this.hit = -Infinity
  }
}
