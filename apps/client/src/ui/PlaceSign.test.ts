import { INTERIOR_MAP } from '@ff2/shared'
import type Phaser from 'phaser'
import { expect, it, vi } from 'vitest'
import type { FarmSession } from '../farm/FarmSession'
import { showFarmSign } from './PlaceSign'

const paint = vi.fn()
const remove = vi.fn()
vi.mock('../trail/BiomeSign', () => ({
  BiomeSign: class {
    showPlace = paint
    destroy = remove
  },
}))

it('reuses one plank across interiors, cleans up on retry and waits for a real host name', () => {
  const once = vi.fn()
  const scene = { events: { once } } as unknown as Phaser.Scene
  const own = {
    biome: 'campo',
    visitedFarm: null,
    store: { doc: { farm: { name: 'Sítio Azul' } } },
  } as unknown as FarmSession
  showFarmSign(scene, own, INTERIOR_MAP.house)
  showFarmSign(scene, own)
  expect(paint.mock.calls).toEqual([
    [INTERIOR_MAP.house, 'Casa'],
    ['campo', 'Sítio Azul'],
  ])
  expect(once).toHaveBeenCalledOnce()
  expect(once).toHaveBeenCalledWith('shutdown', expect.any(Function))
  once.mock.calls[0]![1]()
  expect(remove).toHaveBeenCalledOnce()

  showFarmSign(scene, { ...own, visitedFarm: '' })
  expect(paint).toHaveBeenCalledTimes(2)
  showFarmSign(scene, { ...own, visitedFarm: 'Pé de Serra', biome: 'serra' })
  expect(once).toHaveBeenCalledTimes(2)
  expect(paint).toHaveBeenLastCalledWith('serra', 'Pé de Serra')
})
