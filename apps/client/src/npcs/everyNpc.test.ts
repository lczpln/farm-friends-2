import { readdirSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const SOURCE = fileURLToPath(new URL('..', import.meta.url))
const sources = readdirSync(SOURCE, { recursive: true, encoding: 'utf8' })
  .map((path) => path.replaceAll('\\', '/'))
  .filter((path) => path.endsWith('.ts') && !path.endsWith('.test.ts'))
  .map((path) => ({ path, code: readFileSync(SOURCE + path, 'utf8') }))
const filesWith = (pattern: RegExp) =>
  sources
    .filter(({ code }) => pattern.test(code))
    .map(({ path }) => path)
    .sort()

/**
 * An NPC is made from the base in `npcs/`, never by hand (Lucas 2026-12-31): a new one says only who they are, where
 * they stand, their lines and what is special about them.
 */
describe('every NPC', () => {
  it('is drawn by NpcFigure: by themselves only the other players are', () => {
    expect(filesWith(/\bnew RemoteFigure\(/)).toEqual(['net/RemoteFarmers.ts', 'npcs/NpcFigure.ts'])
  })

  it('walks and looks at people by NpcBody', () => {
    expect(filesWith(/\bnew Npc(Walker|Attention)\(/)).toEqual([])
  })

  it('speaks by the speech of the map, but in the two lessons, whose box steps aside for the player', () => {
    expect(filesWith(/\bnew NpcSpeech\(/)).toEqual(['scenes/base/MapScene.ts'])
    expect(filesWith(/(?<!function )\bopenNpcBox\(/)).toEqual([
      'farm/CedinhoTour.ts',
      'fishing/FishingLesson.ts',
      'npcs/NpcSpeech.ts',
    ])
    expect(filesWith(/(?<!function )\bopenSpeechBox\(/)).toEqual(['npcs/openNpcBox.ts'])
    // The deed is signed before there is a map.
    expect(filesWith(/\bnew DialogBox\(/)).toEqual(['scenes/entry/FarmCreationScene.ts', 'ui/speechBox.ts'])
  })
})
