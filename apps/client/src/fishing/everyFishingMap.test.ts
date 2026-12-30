import { readdirSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const SOURCE = fileURLToPath(new URL('..', import.meta.url))
const files = readdirSync(SOURCE, { recursive: true, encoding: 'utf8' })
  .map((path) => path.replaceAll('\\', '/'))
  .filter((path) => path.endsWith('.ts') && !path.endsWith('.test.ts'))
  .map((path) => ({ path, code: readFileSync(SOURCE + path, 'utf8') }))
const filesWith = (pattern: RegExp) => files.filter(({ code }) => pattern.test(code)).map(({ path }) => path)

/**
 * One system wherever one fishes (Lucas 2026-12-30). The types make a map give its rod to `FishingSpot`; what they
 * cannot see is a map that goes round the shared ways in, as the Rio da estrada did.
 */
describe('every map with fishing', () => {
  it('hears its taps through listenForFishingTaps, which gives them to the rod in hand', () => {
    expect(filesWith(/\bfishing[?!]?\.pointerDown\(/)).toEqual(['fishing/fishingTaps.ts'])
  })

  it('changes the rod from the Bolsa through equipAtWater, which puts it in the hand', () => {
    expect(filesWith(/type: FARM_COMMAND\.equipFishingGear/)).toEqual(['fishing/GearSwitch.ts'])
    const maps = filesWith(/new FishingSpot\(/)
    expect(maps.length).toBeGreaterThan(0)
    expect(maps.filter((path) => !filesWith(/\bequipAtWater\(/).includes(path))).toEqual([])
  })
})
