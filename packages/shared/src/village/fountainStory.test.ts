import { expect, it } from 'vitest'
import { advanceCauso, CAUSOS, causoMemories, readCauso, type CausoId } from '../causoMemories'
import { MAP_ID } from '../maps/mapIds'
import type { PlayerDoc } from '../player/PlayerDoc'
import { canSeeReflection, FOUNTAIN, fountainNight, fountainInView } from './fountainStory'
import { taleReply } from './taleReply'

function player() {
  return { story: { seen: [] } } as unknown as PlayerDoc
}
const night = { map: MAP_ID.village, minute: 1380, raining: false }
const restored = 75000

it('requires Lurdinha’s first clue and a dry night in the restored village; closes on her next line', () => {
  const doc = player()
  const talk = (donated = restored) => taleReply('lurdinha', doc, [], donated)
  expect(talk(restored - 1)).toBeUndefined()
  expect(canSeeReflection(doc, restored, night)).toBe(false)
  expect(advanceCauso(doc, 'sino', FOUNTAIN.told)).toBe(false)
  expect(talk()).toBeUndefined()
  expect(advanceCauso(doc, 'sino', FOUNTAIN.clue)).toBe(false)
  expect(advanceCauso(doc, 'sino', FOUNTAIN.heard)).toBe(true)
  expect(talk(restored - 1)).toBeUndefined()
  expect(taleReply('lurdinha', JSON.parse(JSON.stringify(doc)), [], restored)).toEqual({ fountain: 'hint' })
  expect(talk()).toEqual({ fountain: 'hint' })
  expect(talk()).toBeUndefined()
  expect(canSeeReflection(doc, restored - 1, night)).toBe(false)
  expect(canSeeReflection(doc, restored, { ...night, map: MAP_ID.farm })).toBe(false)
  expect(canSeeReflection(doc, restored, { ...night, raining: true })).toBe(false)
  for (const minute of [1320, 1439, 0, 239]) expect(canSeeReflection(doc, restored, { ...night, minute })).toBe(true)
  for (const minute of [240, 720, 1319]) expect(canSeeReflection(doc, restored, { ...night, minute })).toBe(false)
  expect(advanceCauso(doc, 'sino', FOUNTAIN.reflection)).toBe(true)
  expect(canSeeReflection(doc, restored, night)).toBe(false)
  expect(causoMemories(doc)).toEqual([])
  expect(talk()).toEqual({ fountain: 'ending' })
  expect(talk()).toBeUndefined()
  expect(causoMemories(doc)).toEqual(['sino'])
  expect(doc.story.unreadCausos).toEqual(['sino'])
})
it('each tale has unique persistent beats, awards once even on replay and respects old endings', () => {
  const beats = new Set<string>()
  for (const id of Object.keys(CAUSOS) as CausoId[]) {
    const doc = player()
    const { steps, ending } = CAUSOS[id]
    for (const beat of [...steps, ending]) {
      expect(beats.has(beat)).toBe(false)
      beats.add(beat)
      expect(advanceCauso(doc, id, beat)).toBe(true)
      expect(advanceCauso(doc, id, beat)).toBe(false)
    }
    expect(readCauso(doc, id)).toBe(true)
    doc.story.seen = [ending]
    expect(advanceCauso(doc, id, steps[0] ?? ending)).toBe(false)
    expect(doc.story.unreadCausos).toEqual([])
  }
})

it('gives each player one stable draw per 19:00–05:00 evening, including re-entry after midnight', () => {
  const date = Date.parse('2026-12-27T19:00:00-03:00')
  const hour = 3600000
  let winners = 0
  for (let i = 0; i < 1000; i++) {
    const playerId = 'farmer-' + i
    const night = fountainNight(playerId, date)
    expect(fountainNight(playerId, date - 1)).toBeUndefined()
    expect(fountainNight(playerId, date + 5 * hour)).toBe(night)
    expect(fountainNight(playerId, date + 10 * hour - 1)).toBe(night)
    expect(fountainNight(playerId, date + 10 * hour)).toBeUndefined()
    if (night !== undefined) winners++
  }
  expect(FOUNTAIN.chance).toBe(0.2)
  expect(winners).toBeGreaterThan(150)
  expect(winners).toBeLessThan(250)
})

it('keeps the bowl in the visible camera after removing the HUD', () => {
  const view = { left: -90, right: 90, top: 0, bottom: 120 }
  expect(fountainInView({ x: 0, y: 60 }, view)).toBe(true)
  expect(fountainInView({ x: 70, y: 60 }, view)).toBe(false)
  expect(fountainInView({ x: 0, y: 12 }, view)).toBe(false)
})
