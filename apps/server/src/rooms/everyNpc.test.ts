import { readdirSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { expect, it } from 'vitest'

const ROOMS = fileURLToPath(new URL('.', import.meta.url))
const files = readdirSync(ROOMS).filter((name) => name.endsWith('.ts') && !name.endsWith('.test.ts'))
const filesWith = (pattern: RegExp) => files.filter((name) => pattern.test(readFileSync(ROOMS + name, 'utf8')))

/** `NpcBody` walks, stops for people and looks at them the same for everybody; only the cat goes its own way. */
it('every NPC a room runs moves and looks at people by NpcBody', () => {
  expect(filesWith(/\bnew NpcWalker\(/)).toEqual(['villageCat.ts'])
  expect(filesWith(/\bnew NpcAttention\(/)).toEqual([])
  expect(filesWith(/\bnew NpcBody\(/)).toEqual(['daniloVisit.ts', 'villageNpcs.ts'])
})
