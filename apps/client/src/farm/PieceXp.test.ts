import { expect, it, vi } from 'vitest'
import type { GameFeedback } from '../state/GameFeedback'
import { PieceXp } from './PieceXp'

const AT = { x: 40, y: 80 }
const gain = (xp: number) => ({ xp, levelsGained: 0, level: 3 })

it('raises what the blows on a tree gave when it is down, also by the axe of somebody else, and only once', () => {
  const emit = vi.fn()
  const xp = new PieceXp({ emit } as unknown as GameFeedback)
  xp.add(1, gain(4), false, () => AT)
  xp.add(2, gain(5), false, () => AT)
  xp.add(1, gain(4), true, () => AT)
  expect(emit).toHaveBeenLastCalledWith('earned', { xp: 8, screenX: AT.x, screenY: AT.y })
  xp.down(2, () => AT)
  xp.down(2, () => AT)
  expect(emit).toHaveBeenCalledTimes(2)
  expect(emit).toHaveBeenLastCalledWith('earned', { xp: 5, screenX: AT.x, screenY: AT.y })
})
