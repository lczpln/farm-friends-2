import { levelUnlocks } from '@ff2/shared'
import { expect, it, vi } from 'vitest'
import { unlockLook } from './UnlockBadge'

vi.mock('../kit/CutPaper', () => ({}))

it('keeps the newest decoration at its place under the medal', () => {
  const badge = levelUnlocks(45, 47).find((unlock) => unlock.kind === 'decoration')!
  expect(unlockLook(badge)).toEqual({ iconId: 'mesa-com-toalha-xadrez', name: 'Nova decoração no Tio', home: 'place' })
})
