import type { ActionId } from '../constants/interaction'

/** A whole map cell. */
export interface Cell {
  u: number
  v: number
}

/** Marks a cell with an action (and the seed, for planting); returns false where it cannot be done there. */
export type MarkCell = (cell: Cell, action: ActionId, seedId?: string) => boolean

type Mode = 'idle' | 'pressed' | 'dragging' | 'holding'

/**
 * Way 3 of working the soil (interface doc, 2026-12-05), as a small state machine with no Phaser in it:
 * - press a paint bubble and slide: every cell the finger crosses is marked; lifting ends it;
 * - tap the bubble instead: the cell the bubbles opened on is marked and the tool stays in hand: taps and one-finger
 *   drags mark cells until "Pronto".
 */
export class SoilPainter {
  private mode: Mode = 'idle'
  private pressedAction: ActionId | undefined
  private pressedSeed: string | undefined
  private origin: Cell | undefined
  private lastU = Number.NaN
  private lastV = Number.NaN

  constructor(private readonly mark: MarkCell) {}

  /** The action in hand while holding the tool or painting, else undefined. */
  get action(): ActionId | undefined {
    return this.mode === 'idle' ? undefined : this.pressedAction
  }

  /** The seed in hand while planting. */
  get seedId(): string | undefined {
    return this.mode === 'idle' ? undefined : this.pressedSeed
  }

  get isHolding(): boolean {
    return this.mode === 'holding'
  }

  /** Whether a one-finger drag now paints (so it must not pan the camera). */
  get paintsOnDrag(): boolean {
    return this.mode !== 'idle'
  }

  /** A finger went down on a paint bubble opened over `origin`. */
  press(action: ActionId, origin: Cell, seedId?: string): void {
    this.pressedAction = action
    this.pressedSeed = seedId
    this.origin = origin
    this.mode = 'pressed'
    this.forgetLastCell()
  }

  /** The finger, down, is over this cell (after it travelled past a tap). Marks it once per cell crossed. */
  dragOver(cell: Cell): void {
    if (this.mode === 'pressed') this.mode = 'dragging'
    if ((this.mode !== 'dragging' && this.mode !== 'holding') || !this.pressedAction) return
    if (cell.u === this.lastU && cell.v === this.lastV) return
    this.lastU = cell.u
    this.lastV = cell.v
    this.mark(cell, this.pressedAction, this.pressedSeed)
  }

  /** The finger lifted. A press that never travelled was a tap on the bubble: hold the tool. */
  release(): void {
    if (this.mode === 'pressed' && this.pressedAction && this.origin) {
      this.mode = 'holding'
      this.mark(this.origin, this.pressedAction, this.pressedSeed)
    } else if (this.mode === 'dragging') {
      this.mode = 'idle'
    }
    this.forgetLastCell()
  }

  /** A tap on the ground while holding the tool marks that cell. Returns whether the tap was the painter's. */
  tap(cell: Cell): boolean {
    if (this.mode !== 'holding' || !this.pressedAction) return false
    this.mark(cell, this.pressedAction, this.pressedSeed)
    return true
  }

  /** "Pronto", or anything that ends the work (a walk order): put the tool down. */
  done(): void {
    this.mode = 'idle'
    this.pressedAction = undefined
    this.pressedSeed = undefined
    this.origin = undefined
    this.forgetLastCell()
  }

  private forgetLastCell(): void {
    this.lastU = Number.NaN
    this.lastV = Number.NaN
  }
}
