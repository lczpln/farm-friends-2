import { CROPS } from '@ff2/shared'
import { expect, it } from 'vitest'
import { stallSeeds } from './stallSeeds'

it.each([1, 12, 66])(
  'shows the newest seeds of Nível %i first and the locked ones last, the next to unlock first',
  (level) => {
    const seeds = stallSeeds(level)
    expect(new Set(seeds)).toEqual(new Set(CROPS))
    const levels = seeds.map((crop) => crop.unlockLevel)
    const open = levels.filter((unlock) => unlock <= level)
    const locked = levels.filter((unlock) => unlock > level)
    expect(levels).toEqual([...open.sort((a, b) => b - a), ...locked.sort((a, b) => a - b)])
  },
)
