/**
 * Dice that can be replayed. The server rolls with real randomness and records every roll; the owner's client
 * replays those rolls to apply the same command to its confirmed doc, so both docs stay identical.
 */
export interface RecordedDice {
  random: () => number
  /** The rolls made so far, in order. */
  readonly rolls: number[]
}

export function recordDice(source: () => number = Math.random): RecordedDice {
  const rolls: number[] = []
  return {
    rolls,
    random: () => {
      const roll = source()
      rolls.push(roll)
      return roll
    },
  }
}

/** Dice that give back recorded rolls in order. Asking for more than were recorded means the docs drifted. */
export function replayDice(rolls: readonly number[]): () => number {
  let next = 0
  return () => {
    const roll = rolls[next++]
    if (roll === undefined) throw new Error('replayed command asked for more dice rolls than the server made')
    return roll
  }
}
