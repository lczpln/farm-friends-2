import { expect, it, vi } from 'vitest'
import {
  causoMemories,
  createPlayerDoc,
  defaultStarterLook,
  INTERIOR_MAP,
  MAP_ID,
  MINUTE_MS,
  readCauso,
} from '@ff2/shared'
import { LIGHTNING_CHANCE, LIGHTNING_COOLDOWN_MS, tryLightning } from './lightning'
import { SKY_CHECK_MS } from './skyFeed'

const storm = { rainMm: 0.2, storm: 0.5 }
const hit = () => 0

function player(current = 40) {
  const doc = createPlayerDoc({
    id: 'user-1',
    look: defaultStarterLook('mulher'),
    farm: { name: 'Sítio da Serra', biome: 'serra', world: { x: 10, y: 20 } },
    spawn: { mapId: MAP_ID.farm, x: 4, y: 6 },
    now: 0,
  })
  doc.energy.current = current
  return doc
}

it('does not roll inside, underground, without a reading, or in ordinary rain', () => {
  const roll = vi.fn(hit)
  const doc = player()
  for (const area of [...Object.values(INTERIOR_MAP), MAP_ID.mine])
    expect(tryLightning(doc, area, storm, 0, roll)).toBeUndefined()
  for (const sky of [undefined, { rainMm: 0.19, storm: 1 }, { rainMm: 12, storm: 0.49 }])
    expect(tryLightning(doc, MAP_ID.farm, sky, 0, roll)).toBeUndefined()
  expect(roll).not.toHaveBeenCalled()
  expect(doc).toEqual(player())
})

it('gives only one chance per weather check, even after a room change', () => {
  const doc = player()
  expect(tryLightning(doc, MAP_ID.river, storm, 0, () => LIGHTNING_CHANCE)).toBeUndefined()
  expect(tryLightning(doc, MAP_ID.farm, storm, SKY_CHECK_MS - 1, hit)).toBeUndefined()
  expect(tryLightning(doc, MAP_ID.farm, storm, SKY_CHECK_MS, hit)).toEqual({ energy: 60 })
  expect(doc.energy.current).toBe(doc.energy.max)
})

it('settles passive regeneration before filling the bar and reports only the visible gain', () => {
  const doc = player(92)
  expect(tryLightning(doc, MAP_ID.trail, storm, 3 * MINUTE_MS, hit)).toEqual({ energy: 7 })
  expect(doc.energy.current).toBe(doc.energy.max)
})

it('keeps the page at full energy, remembers cooldown on reload, and awards only energy later', () => {
  const doc = player(100)
  expect(tryLightning(doc, MAP_ID.village, storm, 0, hit)).toEqual({ energy: 0 })
  expect(doc.story.unreadCausos).toEqual(['raio-de-sorte'])
  expect(readCauso(doc, 'raio-de-sorte')).toBe(true)
  const reloaded = structuredClone(doc)
  reloaded.energy.current = 20
  expect(tryLightning(reloaded, MAP_ID.morro, storm, LIGHTNING_COOLDOWN_MS - 1, hit)).toBeUndefined()
  expect(tryLightning(reloaded, MAP_ID.morro, storm, LIGHTNING_COOLDOWN_MS, hit)).toEqual({ energy: 50 })
  expect(causoMemories(reloaded)).toEqual(['raio-de-sorte'])
  expect(reloaded.story.seen).toEqual(doc.story.seen)
  expect(reloaded.story.unreadCausos).toEqual([])
})
