import { describe, expect, it } from 'vitest'
import { HOUR_MS } from '../constants/time'
import type { LevelProgress } from '../player/PlayerDoc'
import { levelSpan } from './level'
import { addHarvestXp, AWAY_AFTER_MS, emptyJar, jarCreatures, markPlayerLeft, openJar, seePlayer } from './rested'

const LEVEL = 5

/** Someone who left the game at time 0. */
function gone(restedXp = 0): LevelProgress {
  const progress = { level: LEVEL, xp: 0, restedXp, jar: emptyJar() }
  markPlayerLeft(progress, 0)
  return progress
}

describe('rested XP', () => {
  it('keeps 5 h away in the jar and gives 20 % of the level once it opens', () => {
    const progress = gone()
    seePlayer(progress, 5 * HOUR_MS)
    expect(progress.restedXp).toBe(0)
    expect(jarCreatures(progress.jar)).toBe(5)
    openJar(progress)
    expect(progress.restedXp).toBe(0.2 * levelSpan(LEVEL))
    expect(progress.jar).toEqual({ hours: 0, told: true })
  })

  it('ignores absences under 10 minutes and gives at once what is too little for the jar', () => {
    const progress = gone()
    seePlayer(progress, AWAY_AFTER_MS - 1)
    expect(progress).toMatchObject({ restedXp: 0, jar: { hours: 0 } })
    seePlayer(progress, AWAY_AFTER_MS - 1 + HOUR_MS)
    expect(progress).toMatchObject({ restedXp: Math.round(0.04 * levelSpan(LEVEL)), jar: { hours: 0, told: false } })
  })

  it('adds up the absences of someone who has not been home, one creature per whole hour', () => {
    const progress = gone()
    seePlayer(progress, 9 * HOUR_MS)
    seePlayer(progress, 9.5 * HOUR_MS)
    expect(jarCreatures(progress.jar)).toBe(9)
    seePlayer(progress, 10 * HOUR_MS)
    expect(jarCreatures(progress.jar)).toBe(10)
  })

  it('never holds more than the pool has room for: one level, 25 h', () => {
    const span = levelSpan(LEVEL)
    const rested = gone()
    seePlayer(rested, 100 * HOUR_MS)
    expect(jarCreatures(rested.jar)).toBe(25)
    openJar(rested)
    expect(rested.restedXp).toBe(span)
    seePlayer(rested, 200 * HOUR_MS)
    expect(rested).toMatchObject({ restedXp: span, jar: { hours: 0 } })

    const halfFull = gone(span / 2)
    seePlayer(halfFull, 100 * HOUR_MS)
    expect(jarCreatures(halfFull.jar)).toBe(12)
    openJar(halfFull)
    expect(halfFull.restedXp).toBe(span)
  })

  it('doubles harvest XP until the pool runs out, then counts the remainder single', () => {
    const progress = { level: 1, xp: 0, restedXp: 15, jar: emptyJar() }
    addHarvestXp(progress, 10)
    expect(progress).toMatchObject({ xp: 20, restedXp: 5 })
    // 5 XP doubled (+10) + remaining 5 XP single (+5) = +15 total (xp 20 -> 35).
    addHarvestXp(progress, 10)
    expect(progress).toMatchObject({ xp: 35, restedXp: 0 })
    // With pool empty, harvest XP is single.
    addHarvestXp(progress, 10)
    expect(progress).toMatchObject({ xp: 45, restedXp: 0 })
  })

  it('doubles a harvest made before the jar opened, and still explains the jar next time', () => {
    const progress = gone()
    seePlayer(progress, 5 * HOUR_MS)
    addHarvestXp(progress, 10)
    expect(progress).toMatchObject({ xp: 20, restedXp: 0.2 * levelSpan(LEVEL) - 10, jar: { hours: 0, told: false } })
    openJar(progress)
    expect(progress.jar.told).toBe(false)
  })
})
