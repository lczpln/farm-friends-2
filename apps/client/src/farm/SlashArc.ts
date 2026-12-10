import { tileToWorld, vec2, type Vec2 } from '@ff2/shared'
import type Phaser from 'phaser'
import { SLASH_FEEL } from '../constants/wilds'

/** Points along the arc: enough for a smooth crescent at the game's size. */
const ARC_STEPS = 18

/**
 * The foice's stroke as a sword cut: a crescent swept round the farmer (a circle on the ground, in tiles, so it turns
 * with the iso view), thick and bright at its head and thinning to nothing at its tail, falling from high on the
 * wind-up side to low on the far side. Drawn as two filled shapes (glow, then core) each frame while it runs.
 */
export class SlashArc {
  private readonly graphics: Phaser.GameObjects.Graphics
  private readonly point = vec2()
  /** The unit line from the farmer to the target, in tiles. */
  private readonly along: Vec2

  /**
   * `farmer` and `target` in tiles: the arc is centred on the farmer and passes through the line to the target;
   * `side` (+1 or -1) picks the side it comes from.
   */
  constructor(
    private readonly scene: Phaser.Scene,
    private readonly farmer: Vec2,
    target: Vec2,
    private readonly side: number,
    depth: number,
  ) {
    const dx = target.x - farmer.x
    const dy = target.y - farmer.y
    const length = Math.hypot(dx, dy) || 1
    this.along = { x: dx / length, y: dy / length }
    this.graphics = scene.add.graphics().setDepth(depth)
  }

  /** Runs the stroke and removes itself. */
  play(): void {
    const feel = SLASH_FEEL
    const run = { head: 0, tail: 0 }
    this.scene.tweens.chain({
      targets: run,
      tweens: [
        {
          head: 1,
          duration: feel.sweepMs,
          ease: 'Quad.easeOut',
          onUpdate: () => this.draw(run.head, Math.max(0, run.head - feel.tailShare), 1),
        },
        {
          tail: 1,
          duration: feel.fadeMs,
          ease: 'Quad.easeIn',
          onStart: () => (run.tail = 1 - feel.tailShare),
          onUpdate: () => this.draw(1, run.tail, 1 - run.tail),
          onComplete: () => this.graphics.destroy(),
        },
      ],
    })
  }

  /** The crescent between `tail` and `head` (shares of the arc), at this opacity. */
  private draw(head: number, tail: number, alpha: number): void {
    const g = this.graphics.clear()
    if (head - tail <= 0) return
    const outer: Vec2[] = []
    const glowInner: Vec2[] = []
    const coreInner: Vec2[] = []
    for (let i = 0; i <= ARC_STEPS; i++) {
      const s = tail + ((head - tail) * i) / ARC_STEPS
      // Thin at the tail, full at the head.
      const width = SLASH_FEEL.widthPx * Math.pow(i / ARC_STEPS, 0.8)
      const centre = this.at(s)
      const ahead = this.at(Math.min(1, s + 0.01))
      const behind = this.at(Math.max(0, s - 0.01))
      // The outward normal on screen: away from the farmer's foot side of the curve.
      let nx = -(ahead.y - behind.y)
      let ny = ahead.x - behind.x
      const n = Math.hypot(nx, ny) || 1
      nx /= n
      ny /= n
      tileToWorld(this.farmer.x, this.farmer.y, this.point)
      if ((centre.x - this.point.x) * nx + (centre.y - this.point.y) * ny < 0) {
        nx = -nx
        ny = -ny
      }
      outer.push({ x: Math.round(centre.x + nx * width * 0.5), y: Math.round(centre.y + ny * width * 0.5) })
      glowInner.push({ x: Math.round(centre.x - nx * width * 0.5), y: Math.round(centre.y - ny * width * 0.5) })
      const core = width * (0.5 - SLASH_FEEL.coreShare)
      coreInner.push({ x: Math.round(centre.x + nx * core), y: Math.round(centre.y + ny * core) })
    }
    g.fillStyle(SLASH_FEEL.glowColour, alpha)
    fillShape(g, [...outer, ...glowInner.reverse()])
    g.fillStyle(SLASH_FEEL.coreColour, alpha)
    fillShape(g, [...outer, ...coreInner.reverse()])
  }

  /** Where the stroke ends on the ground, in tiles: what it cut is thrown that way. */
  get end(): Vec2 {
    return strokeTile(this.farmer, this.along, this.side, 1)
  }

  /** The blade's place at share `s` of the stroke, in world px. */
  private at(s: number): Vec2 {
    const feel = SLASH_FEEL
    const ground = strokeTile(this.farmer, this.along, this.side, s)
    const out = tileToWorld(ground.x, ground.y, vec2())
    out.y -= feel.startLiftPx + (feel.endLiftPx - feel.startLiftPx) * s
    return out
  }
}

/** Fills a closed outline with the graphics' fill style. */
function fillShape(g: Phaser.GameObjects.Graphics, points: readonly Vec2[]): void {
  const [first, ...rest] = points
  if (!first) return
  g.beginPath()
  g.moveTo(first.x, first.y)
  for (const p of rest) g.lineTo(p.x, p.y)
  g.closePath()
  g.fillPath()
}

/** The stroke's ground point at share `s`, in tiles: round the farmer, from one side of the line `along` to the other. */
function strokeTile(farmer: Vec2, along: Vec2, side: number, s: number): Vec2 {
  const angle = (SLASH_FEEL.fromDegrees * (1 - 2 * s) * Math.PI) / 180
  const cos = Math.cos(angle)
  const sin = Math.sin(angle) * side
  return vec2(
    farmer.x + SLASH_FEEL.radiusTiles * (cos * along.x - sin * along.y),
    farmer.y + SLASH_FEEL.radiusTiles * (cos * along.y + sin * along.x),
  )
}
