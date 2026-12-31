import type Phaser from 'phaser'
import { vec2, type Vec2 } from '@ff2/shared'
import { MARSH_EYES } from '../../constants/marshEyes'
import { depthOfFoot } from '../depth'
import { cell } from './land'
import { sprite, type Image } from './MarshAtlas'

/** Where each pair of eyes looks out of the water (world px). */
export const marshEyeSpots = (): Vec2[] =>
  MARSH_EYES.cells.map(([u, v]) => {
    const { x, y } = cell(u, v)
    return vec2(x, y - MARSH_EYES.rise)
  })

/** The eyes in the marsh at night: under the light map as everything there, with a little of their own colour over it. */
export class MarshEyes {
  private readonly pairs: { lit: Image; glow: Image }[]

  constructor(scene: Phaser.Scene) {
    this.pairs = marshEyeSpots().map((at) => ({
      lit: sprite(scene, 'olhos', at, depthOfFoot(at.y)).setTint(MARSH_EYES.tint),
      glow: sprite(scene, 'olhos', at, MARSH_EYES.glow.depth).setTint(MARSH_EYES.glow.tint).setLighting(false),
    }))
  }

  /** `dryShare`: how much of what stands at a world y is out of the rising water. */
  update(time: number, areOut: boolean, dryShare: (y: number) => number) {
    const { paceMs, apart, shutBelow } = MARSH_EYES.blink
    for (const [i, { lit, glow }] of this.pairs.entries()) {
      const share = dryShare(lit.y)
      const isOpen = areOut && share > 0 && Math.sin(time / paceMs + i * apart) > shutBelow
      lit.setVisible(isOpen).setAlpha(share)
      glow.setVisible(isOpen).setAlpha(share * MARSH_EYES.glow.alpha)
    }
  }
}
