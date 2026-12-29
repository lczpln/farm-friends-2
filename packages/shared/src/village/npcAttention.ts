import { facingOfTileDelta, type Facing } from '../iso/facing'
import type { Vec2 } from '../iso/vector'
import { NPC_NOTICE_TILES, NPC_TALK_HOLD_MS } from './villageNpcs'

/** Between two looks nobody gets further than this: whoever stands there now is who they were talking to (tiles). */
const SAME_PLAYER_TILES = 1

/**
 * Who an NPC looks at, one rule for every NPC on every map (Lucas 2026-12-29): whoever talks to them, for as long as
 * the talk holds them, else the nearest player who comes close.
 */
export class NpcAttention {
  private readonly talker: Vec2 = { x: 0, y: 0 }
  private heldUntil = -Infinity

  /** A player talks to them, or trades: they have eyes for nobody else for a while. */
  talkTo({ x, y }: Readonly<Vec2>, now: number): void {
    this.talker.x = x
    this.talker.y = y
    this.heldUntil = now + NPC_TALK_HOLD_MS
  }

  isHeld(now: number): boolean {
    return now < this.heldUntil
  }

  /** The player they look at from where they stand; undefined with nobody about. */
  lookFrom(at: Readonly<Vec2>, players: readonly Readonly<Vec2>[], now: number): Readonly<Vec2> | undefined {
    const talker = this.isHeld(now) ? nearestTo(this.talker, players, SAME_PLAYER_TILES) : undefined
    if (!talker) return nearestTo(at, players, NPC_NOTICE_TILES)
    this.talker.x = talker.x
    this.talker.y = talker.y
    return talker
  }
}

/** The way somebody at `from` faces to look at `to`. */
export function facingTowards(from: Readonly<Vec2>, to: Readonly<Vec2>, fallback: Facing): Facing {
  return facingOfTileDelta(to.x - from.x, to.y - from.y, fallback)
}

function nearestTo(at: Readonly<Vec2>, players: readonly Readonly<Vec2>[], within: number) {
  let best: Readonly<Vec2> | undefined
  let bestDistance = within
  for (const player of players) {
    const distance = Math.hypot(player.x - at.x, player.y - at.y)
    if (distance <= bestDistance) {
      best = player
      bestDistance = distance
    }
  }
  return best
}
