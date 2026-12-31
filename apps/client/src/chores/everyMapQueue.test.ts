import { readdirSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const SOURCE = fileURLToPath(new URL('..', import.meta.url))
const files = readdirSync(SOURCE, { recursive: true, encoding: 'utf8' })
  .map((path) => path.replaceAll('\\', '/'))
  .filter((path) => path.endsWith('.ts') && !path.endsWith('.test.ts'))
  .map((path) => ({ path, code: readFileSync(SOURCE + path, 'utf8') }))
const filesWith = (pattern: RegExp) => files.filter(({ code }) => pattern.test(code)).map(({ path }) => path)

/** Every map's queue is made and driven here, once. */
const MAP_BASE = 'scenes/base/MapScene.ts'

/** Who may make the farmer play a cycle of work. */
const MAY_START_WORK = [
  // The queue's own hands: things to clear, marked plots, the powder on a friend's plants.
  'farm/LuckErrands.ts',
  'farm/WildWork.ts',
  'work/WorkQueue.ts',
  // Not work told by a tap on the ground: a show, a door, a bed, a meal, a horse, an animal in its building.
  'farm/CoopActions.ts',
  'farm/interior/DoorKnock.ts',
  'farm/FarmSleep.ts',
  'farm/GuardDog.ts',
  'farm/MealTime.ts',
  'horses/Whistle.ts',
  'world/brejo/AcupunctureShow.ts',
  'world/brejo/ClinicVisit.ts',
]

/**
 * One queue wherever there is something to clear (Lucas 2026-12-30: "os mapas não devem mudar comportamento entre si").
 * The Brejo picked its finds by a way of its own, so a second "Catar" threw the first away, and no type could tell.
 */
describe('every map with things to clear', () => {
  it('works through the queue: a new file that swings by itself belongs in it, or on the list above with a reason', () => {
    expect(filesWith(/\.startWork\(/).sort()).toEqual([...MAY_START_WORK].sort())
  })

  it('gives whoever clears its things to a SceneChores, which alone takes what the bubbles chose', () => {
    const clearings = filesWith(/new WildWork\(/)
    expect(clearings.length).toBeGreaterThan(0)
    expect(filesWith(/implements ChoreClearing\b/)).toEqual(clearings)
    expect(filesWith(/\.addWild\(/)).toEqual(['chores/SceneChores.ts'])
    expect(filesWith(/new SceneChores\(/)).toEqual([MAP_BASE])
    expect(filesWith(/\bqueue\.choose\(/)).toContain(MAP_BASE)
    expect(filesWith(/\bqueue\.pins\.update\(/)).toContain(MAP_BASE)
  })
})
