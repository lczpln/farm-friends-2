import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { WORK_DURATION_MS, WORK_IMPACT_MS, type ActionId } from '../constants/interaction'
import { MILK_JETS_MS, MILK_MS } from '../constants/barn'
import { WORK_LOOK } from '../constants/effects'
import { LUCK_THROW } from '../constants/luck'
import { MEAL_SHOW } from '../constants/meals'

/** A work cycle as art/characters/<body>.json writes it: frame durations and the frame its blow lands on. */
interface CycleArt {
  durations: number[]
  events?: { frame: number; name: string }[]
}

const BODIES = ['homem', 'mulher']
const cyclesOf = (body: string): Partial<Record<string, CycleArt>> =>
  JSON.parse(readFileSync(new URL(`../../../../art/characters/${body}.json`, import.meta.url), 'utf8')).cycles

describe('work timing', () => {
  for (const body of BODIES) {
    const cycles = cyclesOf(body)
    it(body + ': both milk sounds line up with the jets', () => {
      const cycle = cycles.ordenhar!
      const elapsed = (index: number) => cycle.durations.slice(0, index).reduce((sum, ms) => sum + ms, 0)
      expect(elapsed(cycle.durations.length)).toBe(MILK_MS)
      expect(cycle.events?.filter((e) => e.name === 'jato').map((e) => elapsed(e.frame))).toEqual(MILK_JETS_MS)
    })
    it(body + ': the dish leaves the hands, comes back and is bitten with the cycle', () => {
      const { durations, events } = cycles.comer!
      const startOf = (index: number) => durations.slice(0, index).reduce((sum, ms) => sum + ms, 0)
      const { tossFrame, tossMs, catchFrame, catchMs, biteFrame, biteMs, ms } = MEAL_SHOW
      expect(events?.map(({ frame }) => frame)).toEqual([tossFrame, catchFrame, biteFrame])
      expect([tossFrame, catchFrame, biteFrame, durations.length].map(startOf)).toEqual([tossMs, catchMs, biteMs, ms])
    })
    it(body + ': the good luck powder leaves the hands with the cycle', () => {
      const { durations, events } = cycles[LUCK_THROW.cycle]!
      const startOf = (index: number) => durations.slice(0, index).reduce((sum, ms) => sum + ms, 0)
      expect(events?.map(({ frame }) => startOf(frame))).toEqual([LUCK_THROW.impactMs])
      expect(startOf(durations.length)).toBe(LUCK_THROW.ms)
    })
    for (const [action, look] of Object.entries(WORK_LOOK)) {
      it(`${body}: ${action} lands on the frame of the cycle's event and lasts one work`, () => {
        const cycle = cycles[look!.cycle]!
        expect(cycle, `cycle ${look!.cycle}`).toBeDefined()
        const blow = cycle.events?.[0]
        expect(blow, `the event of ${look!.cycle}`).toBeDefined()
        const landsAt = cycle.durations.slice(0, blow!.frame).reduce((sum, ms) => sum + ms, 0)
        expect(WORK_IMPACT_MS[action as ActionId]).toBe(landsAt)
        expect(cycle.durations.reduce((sum, ms) => sum + ms, 0)).toBe(WORK_DURATION_MS)
      })
    }
  }
})
