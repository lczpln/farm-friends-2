import { vec2 } from '@ff2/shared'
import { describe, expect, it } from 'vitest'
import type { WorldWalker } from '../../world/WorldWalker'
import { WalkUp } from './WalkUp'

const place = { position: vec2(4, 4) }

/** A farmer who gets to the thing at once, or finds no way to it. */
function farmer(hasWay: boolean) {
  const did: string[] = []
  const say = (what: string) => () => void did.push(what)
  const walker = {
    walkBeside: (_: unknown, use: () => void) => {
      if (hasWay) use()
      return hasWay
    },
  } as unknown as WorldWalker
  const walkUp = new WalkUp({
    walker,
    standUp: say('stands up'),
    dropWork: say('drops work'),
    tellPosition: say('tells place'),
  })
  return { walkUp, did, ask: say('asks') }
}

describe('walking up to a thing to use it', () => {
  it('leaves what he was at, and the room hears where he stands before what he asks', () => {
    const { walkUp, did, ask } = farmer(true)
    walkUp.use(place, ask)
    expect(did).toEqual(['stands up', 'drops work', 'tells place', 'asks'])
  })

  it('asks from where he is when there is no way to it: the server judges the reach', () => {
    const { walkUp, did, ask } = farmer(false)
    walkUp.use(place, ask)
    expect(did.slice(-2)).toEqual(['tells place', 'asks'])
  })
})
