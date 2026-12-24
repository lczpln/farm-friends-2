import { FACINGS, type Facing } from '@ff2/shared'
import type Phaser from 'phaser'
import { describe, expect, it } from 'vitest'
import type { Paperdoll } from '../../../entities/Paperdoll'
import { LookTurn, showOnly } from './LookTurn'

const REST: Facing = 'down'

/** A doll that remembers which way it faces and how visible it is. */
function fakeDoll(look: string) {
  const doll = {
    look,
    facing: REST,
    alpha: 0,
    play: (_cycle: string, facing: Facing) => void (doll.facing = facing),
    sprite: { setAlpha: (alpha: number) => void (doll.alpha = alpha) },
  }
  return doll
}
type FakeDoll = ReturnType<typeof fakeDoll>
const asDoll = (doll: FakeDoll) => doll as unknown as Paperdoll

/** A turn whose steps are taken by hand, and what the player sees after each. */
function stage(dolls: FakeDoll[]) {
  let waiting: (() => void) | undefined
  const scene = {
    time: {
      delayedCall: (_ms: number, call: () => void) => {
        waiting = call
        return { remove: () => (waiting = undefined) }
      },
    },
  }
  const turn = new LookTurn(scene as unknown as Phaser.Scene)
  const seen = () => {
    const visible = dolls.filter((doll) => doll.alpha === 1)
    expect(visible).toHaveLength(1)
    return `${visible[0]!.look} ${visible[0]!.facing}`
  }
  const step = () => {
    const call = waiting
    waiting = undefined
    call?.()
  }
  const toEnd = () => {
    const shown = [seen()]
    while (turn.running) {
      step()
      shown.push(seen())
    }
    return shown
  }
  return { turn, seen, step, toEnd }
}

describe('LookTurn', () => {
  it('turns once through every facing, in the old look until the back shows', () => {
    const [old, fresh] = [fakeDoll('old'), fakeDoll('new')]
    showOnly(asDoll(old), asDoll(fresh))
    const { turn, toEnd } = stage([old, fresh])
    turn.run(asDoll(old), asDoll(fresh), REST)
    const facings = [...FACINGS.slice(1), REST]
    expect(toEnd()).toEqual(facings.map((facing, index) => `${index < 3 ? 'old' : 'new'} ${facing}`))
  })

  it('goes on turning when another look is picked on the way, never back to the front in between', () => {
    const [first, second] = [fakeDoll('first'), fakeDoll('second')]
    showOnly(asDoll(first), asDoll(second))
    const { turn, seen, step, toEnd } = stage([first, second])
    turn.run(asDoll(first), asDoll(second), REST)
    step()
    expect(seen()).toBe('first left')
    // the first doll is wanted for the next look: the second takes over at once, and the turn goes on from there
    turn.change()
    first.look = 'third'
    turn.run(asDoll(second), asDoll(first), REST)
    const shown = toEnd()
    expect(shown).toEqual([
      'second up-left',
      'second up',
      'third up-right',
      'third right',
      'third down-right',
      'third down',
    ])
  })
})
