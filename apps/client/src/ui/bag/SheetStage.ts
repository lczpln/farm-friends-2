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
}
