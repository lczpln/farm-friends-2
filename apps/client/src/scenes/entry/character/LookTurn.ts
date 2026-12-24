import { FACINGS, turnedFacing, type Facing } from '@ff2/shared'
import type Phaser from 'phaser'
import { CHARACTER_CYCLE } from '../../../constants/character'
import { LOOK_TURN } from '../../../constants/entry'
import type { Paperdoll } from '../../../entities/Paperdoll'

interface Turn {
  before: Paperdoll
  after: Paperdoll
  /** The facing on show now, and how many are left to the one the farmer rests in. */
  facing: Facing
  stepsLeft: number
  /** The new look shows from here on. */
  changeAt: number
}

/** How many facings a turn that starts at `from` goes through to end at `rest`. */
export function turnSteps(from: Facing, rest: Facing): number {
  const left = (FACINGS.indexOf(rest) - FACINGS.indexOf(from) + FACINGS.length) % FACINGS.length
  return left < LOOK_TURN.leastSteps ? left + FACINGS.length : left
}

/**
 * The farmer turns once on the spot to put on a new look: the old one turns away, the new one comes round. Picks made
 * in a row keep the same turn going, so the farmer never snaps back to the front between them.
 */
export class LookTurn {
  private turn: Turn | undefined
  private timer: Phaser.Time.TimerEvent | undefined

  constructor(private readonly scene: Phaser.Scene) {}

  get running(): boolean {
    return this.turn !== undefined
  }

  /** Turns from `before` to `after`, one over the other, back to the facing `rest`. */
  run(before: Paperdoll, after: Paperdoll, rest: Facing): void {
    const from = this.turn?.facing ?? rest
    const stepsLeft = turnSteps(from, rest)
    this.timer?.remove()
    this.turn = { before, after, facing: from, stepsLeft, changeAt: Math.floor(stepsLeft / 2) }
    this.step()
  }

  /** The new look takes over now, the turn going on (the old doll is wanted for the next look). */
  change(): void {
    if (this.turn) showOnly(this.turn.after, this.turn.before)
  }

  /** Ends at once in the new look; the caller faces the dolls. */
  finish(): void {
    this.change()
    this.timer?.remove()
    this.turn = undefined
  }

  private step(): void {
    const { turn } = this
    if (!turn) return
    turn.facing = turnedFacing(turn.facing, 1)
    turn.stepsLeft--
    for (const doll of [turn.before, turn.after]) doll.play(CHARACTER_CYCLE.idle, turn.facing)
    if (turn.stepsLeft <= turn.changeAt) this.change()
    if (turn.stepsLeft === 0) {
      this.turn = undefined
      return
    }
    const ms = LOOK_TURN.settleMs[turn.stepsLeft - 1] ?? LOOK_TURN.stepMs
    this.timer = this.scene.time.delayedCall(ms, () => this.step())
  }
}

/** One doll of the two on show, the other unseen (its alpha: dressing a doll makes it visible again). */
export function showOnly(shown: Paperdoll, hidden: Paperdoll): void {
  shown.sprite.setAlpha(1)
  hidden.sprite.setAlpha(0)
}
