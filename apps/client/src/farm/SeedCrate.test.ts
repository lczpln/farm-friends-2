import { basicCrateSeeds, createPlayerDoc, defaultStarterLook, SEED_CRATE } from '@ff2/shared'
import { describe, expect, it, vi } from 'vitest'
import { SEED_CRATE_TEXT } from '../constants/farm'
import type { BagView } from '../ui/BagPanel'
import { SeedCrate, type SeedCrateParts } from './SeedCrate'

vi.mock('./shopFeedback', () => ({ shopFeedback: vi.fn() }))

const { todayTab, alwaysTab } = SEED_CRATE_TEXT

/** The sheet as a farmer of this Nível opens it, with these units left of the seeds of the day. */
function openedCrate(level: number, stock: Record<string, number>) {
  const doc = createPlayerDoc({
    id: 'owner',
    look: defaultStarterLook('mulher'),
    farm: { name: 'Sítio', biome: 'campo', world: { x: 0, y: 0 } },
    spawn: { mapId: 'farm', x: 1, y: 1 },
    now: 0,
  })
  doc.progress.level = level
  doc.seedCrate.stock = stock
  const open = vi.fn<(views: readonly BagView[], index?: number) => void>()
  const parts = {
    session: { store: { doc, now: () => 0, onChange: vi.fn() }, on: vi.fn() },
    bag: { open },
  } as unknown as SeedCrateParts
  new SeedCrate(parts).open()
  const [views, index = 0] = open.mock.calls[0]!
  return {
    tabs: views.map((view) => view.title()),
    first: views[index]?.title(),
    seedsOn: (tab: string) => views.find((view) => view.title() === tab)?.entries() ?? [],
  }
}

describe('the seed crate', () => {
  it.each([
    ['on the seeds of the day while any is left', { 'semente-cenoura': 0, 'semente-girassol': 1 }, todayTab],
    ['on the ones it always has once those are sold out', { 'semente-cenoura': 0, 'semente-girassol': 0 }, alwaysTab],
  ])('opens %s', (_, stock, first) => {
    expect(openedCrate(12, stock)).toMatchObject({ tabs: [todayTab, alwaysTab], first })
  })

  it('has no tab for the seeds of the day while none was drawn', () => {
    expect(openedCrate(SEED_CRATE.basicUpToLevel, {})).toMatchObject({ tabs: [alwaysTab], first: alwaysTab })
  })

  it('keeps each seed on its own tab, the newest first', () => {
    const crate = openedCrate(12, { 'semente-cenoura': 3, 'semente-girassol': 20 })
    expect(crate.seedsOn(todayTab).map(({ itemId, label }) => [itemId, label])).toEqual([
      ['semente-girassol', '20'],
      ['semente-cenoura', '3'],
    ])
    const always = crate.seedsOn(alwaysTab).map((entry) => entry.itemId)
    const basics = basicCrateSeeds(12)
    expect(new Set(always)).toEqual(new Set(basics.map((crop) => crop.seedId)))
    const levels = always.map((id) => basics.find((crop) => crop.seedId === id)!.unlockLevel)
    expect(levels).toEqual([...levels].sort((a, b) => b - a))
  })
})
