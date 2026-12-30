import type { BagPoint } from '../BagPanel'

/** What a view draws on the paper where its cells would stand (Tio's model of the house, #201). */
export interface SheetStage {
  /** Stands with its middle at (x, y) on the screen, at the sheet's fade: called as the sheet moves. */
  place(x: number, y: number, alpha: number): void
  /** Its tab came open. */
  enter(): void
  /** Its tab, or the whole sheet, is gone. */
  leave(): void
  /** Where what is paid for it flies to, on the screen. */
  readonly target: BagPoint
  /** Its lines are the view's entries, one each: the player picks them as cells of a grid. */
  readonly rows?: SheetRows
}

export interface SheetRows {
  /** The line at a point of the paper; there may be none there. */
  at(x: number, y: number): number
  /** The middle of a line's picture, on the screen. */
  centreOf(index: number): BagPoint
  /** The lines as they are now, with this one picked (-1: none). */
  draw(picked: number): void
}
