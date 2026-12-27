import { expect, it } from 'vitest'
import { CAUSO_MEMORY, causoMemories } from './causoMemories'
import { FOREST_RAIN_SKETCH, FOREST_VISITOR_SEEN } from './forest/morro'
import { FORGE_ECHO } from './mine/forgeEcho'
import type { PlayerDoc } from './player/PlayerDoc'
import { PANDORA } from './village/npcLines'
import { DANCE } from './village/rehearsal'

it('lists completed causos once in discovery order, never intermediate beats', () => {
  const seen: string[] = [
    DANCE.note,
    DANCE.heard,
    PANDORA.clue,
    PANDORA.witnessed,
    FORGE_ECHO.heard,
    FORGE_ECHO.answered,
    FOREST_VISITOR_SEEN,
  ]
  const doc = { story: { seen } } as PlayerDoc
  expect(causoMemories(doc)).toEqual([])
  seen.push(FOREST_RAIN_SKETCH, CAUSO_MEMORY.lobo, FORGE_ECHO.told, PANDORA.told, CAUSO_MEMORY.saci, FOREST_RAIN_SKETCH)
  expect(causoMemories(doc)).toEqual(['bilu', 'lobo', 'cida', 'pandora', 'saci'])
})
