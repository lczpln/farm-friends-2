interface Point {
  id: number
  x: number
  y: number
}

/** A complete tap after the reveal. Once a finger drags, returning to its starting point still isn't a tap. */
export class ContinueTap {
  private start?: Point

  down({ id, x, y }: Point): void {
    this.start = { id, x, y }
  }

  move({ id, x, y }: Point): void {
    const from = this.start
    if (from && (from.id !== id || Math.hypot(from.x - x, from.y - y) > 8)) this.cancel()
  }

  up(point: Point): boolean {
    this.move(point)
    const tapped = !!this.start
    this.cancel()
    return tapped
  }

  cancel(): void {
    this.start = undefined
  }
}
