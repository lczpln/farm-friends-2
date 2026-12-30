import { REACTION, REACTION_MS } from '@ff2/shared'
import { expect, it } from 'vitest'
import { ReactionPace } from './ReactionPace'

it('sends a sticker at once and only the last of those picked meanwhile, as the first one ends', () => {
  const pace = new ReactionPace()
  pace.pick(REACTION.oi)
  expect(pace.next(1000)).toBe(REACTION.oi)
  pace.pick(REACTION.kkk)
  pace.pick(REACTION.festa)
  expect(pace.next(1000 + REACTION_MS - 1)).toBeUndefined()
  expect(pace.next(1000 + REACTION_MS)).toBe(REACTION.festa)
  expect(pace.next(1000 + 3 * REACTION_MS)).toBeUndefined()
})
