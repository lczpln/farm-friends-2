import { MAX_WAITING_CHORES } from '@ff2/shared'
import type { WildAction } from '../constants/wilds'
import type { Cell } from '../interaction/SoilPainter'
import { pieceKey, type Errand } from './Errand'

/** A wild thing to clear, as it stood when he was told. */
export interface WildChore {
  kind: 'wild'
  pieceId: number
  action: WildAction
  stage: string
}

/** Plots painted one after another: he works them nearest first. `cell` is the first one marked. */
export interface PlotsChore {
  kind: 'plots'
  cell: Cell
  /** One place by itself, a tree's: no other plot joins it. */
  isLone: boolean
}

/** Something to go to and use once. */
export interface ErrandChore {
  kind: 'errand'
  errand: Errand
}

export type ChoreWork = WildChore | PlotsChore | ErrandChore

/** One thing the farmer was told to do. */
export interface Chore {
  readonly id: number
  readonly work: ChoreWork
  /** Told while he had nothing to do: he goes at once, whatever comes of it. */
  readonly atOnce: boolean
  /** He set off to it. */
  started: boolean
  /** He is at it, or one step away: its number has done its job. */
  reached: boolean
  /** It wore a number, so it keeps one until he gets there, even as the last one left. */
  numbered: boolean
}

export interface ChoreNumber {
  chore: Chore
  /** 1 is the next one he gets to. */
  number: number
}

/**
 * What the farmer was told to do, in the order he was told (Lucas 2026-12-25): the first is the one
 * he is on. Pure: `FarmerChores` moves him, `ChorePins` shows the numbers.
 */
export class ChoreList {
  private readonly chores: Chore[] = []
  private lastId = 0

  get all(): readonly Chore[] {
    return this.chores
  }

  get current(): Chore | undefined {
    return this.chores[0]
  }

  get last(): Chore | undefined {
    return this.chores.at(-1)
  }

  /** As many numbers on show as fit: the thing he is at work on wears none, so it takes no place from the others. */
  get isFull(): boolean {
    return this.waiting.length >= MAX_WAITING_CHORES
  }

  /** Joins the end; undefined when there is no room for one more. */
  add(work: ChoreWork): Chore | undefined {
    if (this.isFull) return undefined
    const atOnce = this.chores.length === 0
    const chore: Chore = { id: ++this.lastId, work, atOnce, started: false, reached: false, numbered: false }
    this.chores.push(chore)
    if (this.chores.length > 1) for (const told of this.chores) told.numbered = true
    return chore
  }

  find(id: number | undefined): Chore | undefined {
    return this.chores.find((chore) => chore.id === id)
  }

  /** The chore on a thing (`pieceKey`, `Errand.key`), if it is one of them. */
  on(key: string): Chore | undefined {
    return this.chores.find(({ work }) => keyOf(work) === key)
  }

  /** Takes one out, wherever it stands: the others move up. */
  remove(chore: Chore): void {
    const index = this.chores.indexOf(chore)
    if (index >= 0) this.chores.splice(index, 1)
  }

  clear(): void {
    this.chores.length = 0
  }

  /** The numbers on show, 1 first. One thing alone wears none: there is no order to tell. */
  numbers(): ChoreNumber[] {
    return this.waiting.map((chore, index) => ({ chore, number: index + 1 })).filter(({ chore }) => chore.numbered)
  }

  private get waiting(): Chore[] {
    return this.chores.filter((chore) => !chore.reached)
  }
}

/** Whether each thing wears the number it wore, and nothing else wears one. */
export const areSameNumbers = (now: readonly ChoreNumber[], before: readonly ChoreNumber[]): boolean =>
  now.length === before.length &&
  now.every(({ chore, number }, i) => chore === before[i]!.chore && number === before[i]!.number)

/** What names the thing a chore is on; none for plots, which are many. */
function keyOf(work: ChoreWork): string | undefined {
  if (work.kind === 'plots') return undefined
  return work.kind === 'wild' ? pieceKey(work.pieceId) : work.errand.key
}
