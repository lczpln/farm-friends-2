import { expect, it } from 'vitest'
import { tappedAmong, type NameBody } from './nameBox'

const standing = (id: string, x: number, y: number): NameBody => ({
  id,
  x,
  y,
  head: 41,
  moving: false,
  named: 'around',
})

it('gives a tap to who is in front, but the head peeking out behind is still theirs', () => {
  const behind = standing('ana', 0, 0)
  const front = standing('beto', 6, 18)
  expect(tappedAmong([behind, front], 2, -10)?.id).toBe('beto')
  // Over Beto's head, inside the pad around it: Ana's face.
  expect(tappedAmong([behind, front], 2, -26)?.id).toBe('ana')
  expect(tappedAmong([behind, front], 0, -45)?.id).toBe('ana')
  expect(tappedAmong([behind, front], 60, 0)).toBeUndefined()
})
