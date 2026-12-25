import { tileToWorld, vec2 } from '@ff2/shared'
import type Phaser from 'phaser'
import { PIECES_ATLAS_KEY } from '../../constants/assets'
import { DEPTH } from '../../constants/depth'
import { WATER_LITTER, type WaterLitterSpot } from '../../constants/water'
import { prefersReducedMotion } from '../../ui/kit/feel'
import { loopSpreadAt } from '../loopSpread'
import { litterBob } from './waterLook'

/** A piece of litter as the shader knows it (world px): the foam and the oil keep off it. */
export interface AfloatLitter {
  x: number
  y: number
  reach: number
}

interface Piece extends AfloatLitter {
  image: Phaser.GameObjects.Image
  beat: number
}

/** Litter half sunk in a polluted stream, bobbing in place. Its images carry no name: nothing mirrors or taps them. */
export class WaterLitter {
  readonly afloat: readonly AfloatLitter[]
  private readonly pieces: readonly Piece[]

  constructor(scene: Phaser.Scene, spots: readonly WaterLitterSpot[]) {
    this.pieces = spots.map(({ frame, at, reachPx }) => {
      const place = tileToWorld(at[0], at[1], vec2())
      const x = Math.round(place.x)
      const y = Math.round(place.y)
      const image = scene.add.image(x, y, PIECES_ATLAS_KEY, frame).setDepth(DEPTH.water + WATER_LITTER.overWater)
      return { image, x, y, reach: reachPx, beat: loopSpreadAt(x, y) }
    })
    this.afloat = this.pieces
  }

  /** `seconds`: the water's own clock. */
  update(seconds: number): void {
    if (prefersReducedMotion()) return
    for (const { image, y, beat } of this.pieces) image.y = y + litterBob(seconds, beat)
  }
}
