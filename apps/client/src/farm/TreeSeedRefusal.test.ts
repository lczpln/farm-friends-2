import { FARM_REFUSAL, ORCHARD, TREE_SEEDS } from '@ff2/shared'
import type Phaser from 'phaser'
import { describe, expect, it, vi } from 'vitest'
import type { GameAudio } from '../audio/GameAudio'
import type { Toast } from '../ui/kit/Toast'
import { TreeSeedRefusal } from './TreeSeedRefusal'

vi.mock('../ui/kit/Toast', () => ({ TOAST_PRESENTED: 'toast-presented' }))

function refusalWith(toast: Pick<Toast, 'show'>): TreeSeedRefusal {
  const lines = { setDepth: () => lines, setVisible: () => lines }
  const scene = { add: { graphics: () => lines }, events: { on: vi.fn() } }
  return new TreeSeedRefusal(
    scene as unknown as Phaser.Scene,
    toast as unknown as Toast,
    { play: vi.fn() } as unknown as GameAudio,
  )
}

describe('a tree seed refused', () => {
  const ids = [...TREE_SEEDS.map((seed) => seed.id), ...ORCHARD.map((tree) => tree.sapling)]

  it.each(ids)('says why with the icon of %s itself', (seedId) => {
    const show = vi.fn()
    const refusal = refusalWith({ show })
    const reasons = [FARM_REFUSAL.noRoomForTree, FARM_REFUSAL.closesTheWay, FARM_REFUSAL.fruitTreesTooClose]
    for (const reason of reasons) refusal.show(reason, seedId)
    expect(show.mock.calls.map(([, iconId]) => iconId)).toEqual(reasons.map(() => seedId))
  })
})
