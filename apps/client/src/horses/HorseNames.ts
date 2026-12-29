import { horseSheet, type Vec2 } from '@ff2/shared'
import { HORSE_LOOK, HORSE_NAME, HORSE_NAME_NEAR_TILES, HORSE_TARGET } from '../constants/horses'
import { NAME_TIMES } from '../constants/nameTags'
import type { NamedFigure } from '../names/PlayerNames'
import { nearestNamed } from './nearestNamed'
import type { WaitingHorses } from './WaitingHorses'

export interface HorseNamesParts {
  waiting: WaitingHorses
  /** The player's id and where they stand (tiles). */
  rider: () => string
  position: () => Vec2
  /** Whether they stand by somebody of the map whose own name shows. */
  isByVillager: () => boolean
}

/**
 * The names over the waiting horses (#888): everybody can tell whose each is (Lucas 2026-12-29). One's own always shows
 * near it; of the others' only the nearest, and none beside a villager, or their names pile up over the stable (critic).
 * A tap shows any of them. One on its way has none until it stands.
 */
export class HorseNames {
  /** The last horse tapped, and until when its name shows wherever the player is. */
  private tapped: { owner: string; until: number } | undefined
  private nearest: string | undefined

  constructor(private readonly parts: HorseNamesParts) {}

  tappedOn(owner: string): void {
    this.tapped = { owner, until: performance.now() + NAME_TIMES.tappedShows }
  }

  appendTo(names: NamedFigure[]): void {
    const { waiting } = this.parts
    const rider = this.parts.rider()
    const { x: u, y: v } = this.parts.position()
    const tilesAway = new Map<string, number>()
    for (const [owner, { at, isWalking }] of waiting.all)
      if (!isWalking) tilesAway.set(owner, Math.hypot(at.x - u, at.y - v))
    const isOwnNear = (tilesAway.get(rider) ?? Infinity) <= HORSE_NAME_NEAR_TILES
    tilesAway.delete(rider)
    this.nearest = this.parts.isByVillager() ? undefined : nearestNamed(tilesAway, this.nearest)
    for (const [owner, { figure, isWalking }] of waiting.all) {
      const { x, y, visible } = figure.body
      const isTapped = this.tapped?.owner === owner && performance.now() < this.tapped.until
      const isNamed = (owner === rider ? isOwnNear : owner === this.nearest) || isTapped
      const { name } = horseSheet(figure.horse)
      names.push({
        // Another horse of the same owner's is another figure, with a name of its own.
        id: `${HORSE_TARGET}:${owner}:${figure.horse}`,
        name: owner === rider ? name : HORSE_NAME(name, waiting.ownerName(owner)),
        x,
        y,
        head: HORSE_LOOK[figure.horse].head,
        moving: isWalking,
        named: 'around',
        silent: !visible || isWalking || !isNamed,
      })
    }
  }
}
