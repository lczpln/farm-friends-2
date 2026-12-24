import { describe, expect, it } from 'vitest'
import { DAY_MS, MINUTE_MS } from '../constants/time'
import { CEDINHO } from './cedinhoLines'
import { LURDINHA } from './lurdinhaLines'
import { villagerMoments, type VillagerMoment } from './storyteller'

/** A Brasília wall-clock time (UTC-3). */
const brasilia = (hour: number, minute = 0) => Date.UTC(2026, 11, 11, hour + 3, minute)
const CLEAR = { raining: false, frost: false }
const energyOf = (current: number, now: number) => ({ energy: { current, max: 100, updatedAt: now, sleep: null } })

describe('a villager who tells a story', () => {
  it('tells the tale once, in order, then only takes turns with the chat', () => {
    const seen = ['intro']
    const day = brasilia(15)
    const told = Array.from({ length: 29 }, () => LURDINHA.next(seen, day, []))
    expect(told.slice(0, 19)).toEqual(Array.from({ length: 19 }, (_, i) => i))
    expect(told.slice(19)).toEqual(Array.from({ length: 10 }, (_, i) => 9 + i))
    expect(seen).toHaveLength(2)
  })

  it('says each moment once a day, never first, and the tale goes on where it was', () => {
    const seen: string[] = []
    const day = brasilia(12)
    const say = (now: number, moments: VillagerMoment[]) => LURDINHA.lines[LURDINHA.next(seen, now, moments)]
    expect(say(day, ['chuva'])).toContain('é da família')
    expect(say(day, ['chuva', 'almoco'])).toContain('Olha a chuva')
    expect(say(day, ['chuva', 'almoco'])).toContain('Já almoçou')
    expect(say(day, ['chuva', 'almoco'])).toContain('comida de boi')
    expect(say(day + DAY_MS, ['chuva'])).toContain('Olha a chuva')
    // Yesterday's two markers are gone.
    expect(seen).toHaveLength(2)
  })

  it('skips a moment the villager has no line for, and keeps each villager apart', () => {
    const seen: string[] = []
    const day = brasilia(12)
    LURDINHA.next(seen, day, [])
    expect(CEDINHO.lines[CEDINHO.next(seen, day, ['almoco'])]).toContain('Chegou bem?')
    expect(CEDINHO.lines[CEDINHO.next(seen, day, ['geada', 'almoco'])]).toContain('Hora do almoço!')
    expect(CEDINHO.lines[CEDINHO.next(seen, day, ['geada', 'almoco'])]).toContain('Aposentei na segunda')
  })

  it.each([
    [7, 59, ['cedo']],
    [8, 0, []],
    [11, 0, ['almoco']],
    [13, 0, []],
    [18, 0, ['tarde']],
  ])('knows the hour at %i:%i', (hour, minute, moments) => {
    const now = brasilia(hour, minute)
    expect(villagerMoments(energyOf(100, now), now, CLEAR)).toEqual(moments)
  })

  it('notices frost, rain and tiredness before the hour, with the energy regained since', () => {
    const now = brasilia(12)
    const tired = energyOf(19, now)
    expect(villagerMoments(tired, now, { raining: true, frost: true })).toEqual(['geada', 'chuva', 'energia', 'almoco'])
    expect(villagerMoments(tired, now + 10 * MINUTE_MS, CLEAR)).toEqual(['almoco'])
  })
})
