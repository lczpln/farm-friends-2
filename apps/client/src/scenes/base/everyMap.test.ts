import { readdirSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const SOURCE = fileURLToPath(new URL('../..', import.meta.url))
const scenesOfTheirOwn = readdirSync(SOURCE, { recursive: true, encoding: 'utf8' })
  .map((path) => path.replaceAll('\\', '/'))
  .filter((path) => path.endsWith('.ts') && !path.endsWith('.test.ts'))
  .filter((path) => /\bextends (Phaser\.)?Scene\b/.test(readFileSync(SOURCE + path, 'utf8')))

/** Screens with no farmer walking on them. */
const NOT_MAPS = [
  'scenes/BootScene.ts',
  'scenes/entry/CharacterScene.ts',
  'scenes/entry/FarmCreationScene.ts',
  'scenes/entry/LoginScene.ts',
  'scenes/entry/TitleScene.ts',
]
/** Still to come over to the base; none may join them. */
const NOT_YET = ['FarmScene'].map((name) => `scenes/${name}.ts`)

/**
 * A map is made from `MapScene`, never from Phaser's own scene (Lucas 2026-12-30): there everything the game has on
 * every map comes set up, the queue, the HUD, the Bolsa, the reactions, the voices. Wired by hand, something is forgotten.
 */
describe('every map', () => {
  it('comes from MapScene: only a screen that is no map may be a scene of its own', () => {
    expect(scenesOfTheirOwn.sort()).toEqual([...NOT_MAPS, ...NOT_YET, 'scenes/base/MapScene.ts'].sort())
  })
})
