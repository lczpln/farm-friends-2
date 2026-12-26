import type Phaser from 'phaser'
import { DEPTH } from '../constants/depth'
import { BITE_CUE, BOBBER } from '../constants/fishing'
import type { WaterFloat } from '../world/water/waterRings'

interface Point {
  readonly x: number
  readonly y: number
}

/** A fishing line in the world, the player's or somebody else's: from the rod's tip to the bobber on the water. */
export class FishingLine {
  private readonly world: Phaser.GameObjects.Graphics
  private readonly hand = { x: 0, y: 0 }
  private readonly bobber = { x: 0, y: 0 }
  private floating: WaterFloat | undefined

  constructor(scene: Phaser.Scene) {
    // The bobber lies on the water, under everyone standing.
    this.world = scene.add.graphics().setDepth(DEPTH.groundMarkers)
  }

  /** From the hand to the bobber (world px). */
  place(hand: Point, bobber: Point): void {
    this.moveHand(hand.x, hand.y)
    this.moveFloat(bobber.x, bobber.y)
  }

  /** The float now lies here (world px): a fish running with it. */
  moveFloat(x: number, y: number): void {
    this.bobber.x = x
    this.bobber.y = y
  }

  /** The line now leaves this point (world px): the rod's tip as the farmer moves it. */
  moveHand(x: number, y: number): void {
    this.hand.x = x
    this.hand.y = y
  }

  /** Only the rings on the water, `ageMs` old, with no line there any more (a fish that fell back in). */
  drawSplashOnly(ageMs: number): void {
    this.floating = undefined
    this.drawSplash(this.world.clear(), ageMs)
  }

  destroy(): void {
    this.world.destroy()
  }

  /** The float while it lies on the water (world px): the water rests and rings round it. */
  get float(): WaterFloat | undefined {
    return this.floating
  }

  /** No line yet: the rod is still throwing it. */
  clear(): void {
    this.floating = undefined
    this.world.clear()
  }

  /**
   * The line in the water: floating (`bite` = 0) or pulled under by a bite (0-1). `biteAgeMs` is how long the fish
   * has been biting (null while it has not): splash rings spread from the bobber meanwhile.
   */
  draw(timeMs: number, bite: number, biteAgeMs: number | null, strainAge?: number): void {
    const g = this.world.clear()
    const bob = Math.round(Math.sin((timeMs / BOBBER.bobMs) * Math.PI * 2) * BOBBER.bobPx)
    const twitch = bite > 0 && Math.floor(timeMs / BOBBER.twitchMs) % 2 === 0 ? 1 : 0
    const x = Math.round(this.bobber.x)
    const y = Math.round(this.bobber.y + bob + bite * BOBBER.dipPx + twitch)
    if (biteAgeMs !== null) this.drawSplash(g, biteAgeMs)
    const strain = strainAge === undefined ? 0 : Math.max(0, 1 - strainAge / BOBBER.strainMs)
    const shake = Math.round(Math.sin(((strainAge ?? 0) / BOBBER.strainMs) * Math.PI * 4) * BOBBER.strainPx * strain)
    this.drawSaggingLine(g, x, y - BOBBER.radius, BOBBER.lineSagPx * (1 - bite), shake, strain)
    this.floating = { x, y, biting: bite > 0 }
    const r = BOBBER.radius
    g.fillStyle(BOBBER.colours.outline).fillCircle(x, y, r + 1)
    g.fillStyle(BOBBER.colours.bottom).fillCircle(x, y, r)
    if (bite < 1) g.fillStyle(BOBBER.colours.top).fillRect(x - r, y - r, r * 2, r)
  }

  /** The line from the rod's tip to (x, y), hanging `sag` px at its middle: a quadratic curve in straight pieces. */
  private drawSaggingLine(
    g: Phaser.GameObjects.Graphics,
    x: number,
    y: number,
    sag: number,
    shake: number,
    strain: number,
  ): void {
    const x0 = this.hand.x + Math.sign(x - this.hand.x) * Math.round(BOBBER.radius * strain)
    const y0 = this.hand.y + Math.round(BOBBER.radius * strain)
    if (strain > 0) {
      // A loaded rod flexes beyond the baked tip towards the water.
      g.lineStyle(BOBBER.strainPx, BOBBER.colours.outline).beginPath().moveTo(this.hand.x, this.hand.y)
      g.lineTo(x0, this.hand.y).lineTo(x0, y0).strokePath()
    }
    // The control point of a curve whose middle hangs `sag` below the chord's middle.
    const cx = (x0 + x) / 2 + 2 * shake
    const cy = (y0 + y) / 2 + sag * 2
    g.lineStyle(1, BOBBER.colours.line, BOBBER.lineAlpha)
    g.beginPath()
    g.moveTo(x0, y0)
    for (let i = 1; i <= BOBBER.lineSegments; i++) {
      const t = i / BOBBER.lineSegments
      const u = 1 - t
      g.lineTo(u * u * x0 + 2 * u * t * cx + t * t * x, u * u * y0 + 2 * u * t * cy + t * t * y)
    }
    g.strokePath()
  }

  private drawSplash(g: Phaser.GameObjects.Graphics, ageMs: number): void {
    const { rings, ringPeriodMs, ringMaxPx, ringAlpha, ringSquash } = BITE_CUE
    for (let i = 0; i < rings; i++) {
      const t = ((ageMs + (i * ringPeriodMs) / rings) % ringPeriodMs) / ringPeriodMs
      const w = Math.max(1, Math.round(t * ringMaxPx * 2))
      g.lineStyle(1, BOBBER.colours.line, ringAlpha * (1 - t))
      g.strokeEllipse(this.bobber.x, this.bobber.y, w, Math.max(1, Math.round(w * ringSquash)))
    }
  }
}
