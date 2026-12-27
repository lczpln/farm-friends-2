import { describe, expect, it } from 'vitest'
import { defaultStarterLook } from '../account'
import { createPlayerDoc } from '../player/createPlayerDoc'
import { MINE_OPEN_LEVEL } from './constants'
import { FORGE_ECHO, ForgeRhythm, awaitsEcho, cidaMemory } from './forgeEcho'

describe("Cida's memory", () => {
  it('keeps each clue once, without replacing other tales or changing the economy', () => {
    const doc = createPlayerDoc({
      id: 'echo',
      look: defaultStarterLook('mulher'),
      farm: { name: 'Serra', biome: 'serra', world: { x: 0, y: 0 } },
      spawn: { mapId: 'vila', x: 1, y: 1 },
      now: 0,
    })
    doc.story.seen.push('other')
    expect(cidaMemory(doc)).toBeUndefined()
    expect(awaitsEcho(doc.story.seen)).toBe(false)
    doc.progress.level = MINE_OPEN_LEVEL
    const before = JSON.stringify(doc)
    expect(cidaMemory(doc)).toBe('hint')
    expect(cidaMemory(doc)).toBeUndefined()
    expect(awaitsEcho(doc.story.seen)).toBe(true)
    doc.story.seen.push(FORGE_ECHO.answered)
    expect(awaitsEcho(doc.story.seen)).toBe(false)
    expect(cidaMemory(doc)).toBe('ending')
    expect(cidaMemory(doc)).toBeUndefined()
    expect(doc.story.seen).toEqual(['other', FORGE_ECHO.heard, FORGE_ECHO.answered, FORGE_ECHO.told])
    expect(doc.story.unreadCausos).toEqual(['cida'])
    expect(JSON.stringify({ ...doc, story: { ...doc.story, seen: ['other'], unreadCausos: undefined } })).toBe(before)
  })

  it('counts only consecutive tall, tall, low taps on the same seat', () => {
    const a = new ForgeRhythm()
    const b = new ForgeRhythm()
    expect(a.tap(true)).toBe(false)
    expect(b.tap(true)).toBe(false)
    expect(a.tap(false)).toBe(false)
    expect(a.tap(true)).toBe(false)
    expect(a.tap(true)).toBe(false)
    expect(a.tap(true)).toBe(false)
    expect(b.tap(false)).toBe(false)
    expect(a.tap(false)).toBe(true)
    expect(a.tap(false)).toBe(false)
  })
})
