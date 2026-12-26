import type { Vec2, WildSpot } from '@ff2/shared'
import type Phaser from 'phaser'
import { CHARACTER_CYCLE } from '../constants/character'
import { ACTION } from '../constants/interaction'
import { chopFeelOf, WILD_SWING } from '../constants/wilds'
import type { RemoteFarmers } from '../net/RemoteFarmers'
import { chopLoudness } from './chopEarshot'
import type { Blow } from './TreeChop'

/** What to show as another player's axe bites. */
type Lands = (blow: Blow) => void

/**
 * Another player's blows on trees (Lucas 2026-12-25: they stood still while the tree fell). The room tells of a blow as
 * it lands, so their swing starts then and what the blow did shows as the drawn axe gets there: until then the piece
 * stands as it was (`holds`).
 */
export class OthersChops {
  /** The blows on their way to each piece. */
  private readonly swings = new Map<number, Set<Phaser.Time.TimerEvent>>()

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly farmers: RemoteFarmers,
    /** Where this player stands (tiles). */
    private readonly ear: () => Vec2,
  ) {}

  /** Whether a piece still has to look as it was before the blow on its way. */
  holds(pieceId: number): boolean {
    return this.swings.has(pieceId)
  }

  /** The player on this seat struck the piece: they swing, and `lands` runs as the axe bites. */
  struck(sessionId: string | undefined, spot: WildSpot, isLast: boolean, lands: Lands): void {
    const figure = sessionId === undefined ? undefined : this.farmers.figureOf(sessionId)
    const { impactMs, durationMs } = WILD_SWING[ACTION.chop]
    figure?.swing(CHARACTER_CYCLE.chop, spot.position, durationMs)
    const swings = this.swings.get(spot.id) ?? new Set()
    this.swings.set(spot.id, swings)
    const swing = this.scene.time.delayedCall(impactMs, () => {
      swings.delete(swing)
      if (swings.size === 0 && this.swings.get(spot.id) === swings) this.swings.delete(spot.id)
      figure?.holdPose(chopFeelOf(isLast).holdMs)
      const loudness = chopLoudness(spot.position, this.ear())
      const foot = figure?.ground ?? spot.position
      lands({ foot, edge: figure?.axeEdge, knocks: loudness === 1, isOwn: false, loudness })
    })
    swings.add(swing)
  }

  /** This player brought the piece down first: the blows on their way to it have nothing left to strike. */
  drop(pieceId: number): void {
    this.swings.get(pieceId)?.forEach((swing) => swing.remove())
    this.swings.delete(pieceId)
  }
}
