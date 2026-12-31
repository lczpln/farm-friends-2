import type { UsePlace, Vec2 } from '@ff2/shared'
import type { WorldWalker } from '../../world/WorldWalker'

export interface WalkUpParts {
  walker: WorldWalker
  /** He gets up from where he sits. */
  standUp: () => void
  /** What he was told to do is off. */
  dropWork: () => void
  /** The room is told where he stands: what he asks for next is judged from there. */
  tellPosition: () => void
}

/** How the farmer goes to a thing to use it, the same on every map. Any walk calls off what he was told before. */
export class WalkUp {
  constructor(private readonly parts: WalkUpParts) {}

  /** To a ground point (tiles), along a path around obstacles; false when there is no way there. */
  to({ x, y }: Vec2, onArrival?: () => void): boolean {
    this.freeHim()
    return this.parts.walker.walkTo(x, y, onArrival)
  }

  /** To the nearest place beside something, where `use` runs; false when there is no way to it. */
  beside(place: UsePlace, use: () => void): boolean {
    this.freeHim()
    return this.parts.walker.walkBeside(place, use)
  }

  /** Beside something to ask the room for what it does; with no way to it, he asks from where he is. */
  use(place: UsePlace, ask: () => void): void {
    const arrive = () => {
      this.parts.tellPosition()
      ask()
    }
    if (!this.beside(place, arrive)) arrive()
  }

  private freeHim(): void {
    this.parts.standUp()
    this.parts.dropWork()
  }
}
