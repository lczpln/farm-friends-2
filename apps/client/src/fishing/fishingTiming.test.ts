import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { CHARACTER_CYCLE } from '../constants/character'
import { ROD } from '../constants/fishing'

/** A cycle as art/characters/<body>.json writes it: frame durations and its events. */
interface CycleArt {
  durations: number[]
  events?: { frame: number; name: string }[]
}

const cyclesOf = (body: string): Partial<Record<string, CycleArt>> =>
  JSON.parse(readFileSync(new URL(`../../../../art/characters/${body}.json`, import.meta.url), 'utf8')).cycles

describe('rod timing (#420)', () => {
  for (const body of ['homem', 'mulher']) {
    it(`${body}: the line shows on the cast's throw frame`, () => {
      const cast = cyclesOf(body)[CHARACTER_CYCLE.cast]!
      const thrown = cast.events?.find((event) => event.name === 'cast')
      expect(thrown).toBeDefined()
      expect(ROD.lineAfterMs).toBe(cast.durations.slice(0, thrown!.frame).reduce((sum, ms) => sum + ms, 0))
      expect(ROD.castMs).toBe(cast.durations.reduce((sum, ms) => sum + ms, 0))
    })
  }
})
