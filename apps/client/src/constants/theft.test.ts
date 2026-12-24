import { readFileSync } from 'node:fs'
import { CHARACTER_BODIES, THEFT } from '@ff2/shared'
import { describe, expect, it } from 'vitest'
import type { AsepriteSheet } from '../entities/asepriteSheet'
import { THEFT_CYCLE, theftFrame, milkTheftFrame } from './theft'

it.each(CHARACTER_BODIES)('repeats all six milking poses on %s through the entire theft', (body) => {
  const path = new URL(`../../public/assets/atelier/personagens/${body}/corpo.json`, import.meta.url)
  const sheet = JSON.parse(readFileSync(path, 'utf8')) as AsepriteSheet
  const tags = sheet.meta.frameTags.filter((t) => t.name.startsWith(THEFT_CYCLE.milk + '-'))
  expect(tags).toHaveLength(8)
  expect(tags.every((t) => t.to - t.from === 5)).toBe(true)
  const frames = Array.from({ length: THEFT.takeMs / 200 }, (_, i) =>
    milkTheftFrame((i * 200) / THEFT.takeMs, THEFT.takeMs),
  )
  expect(frames).toEqual([0, 1, 2, 3, 4, 5, 0, 1, 2, 3, 4, 5, 0, 1, 2])
})

describe('crop theft pose', () => {
  it('crouches once and stays down through a full bar while waiting for the room', () => {
    const sequence = Array.from({ length: THEFT.takeMs + 1 }, (_, ms) => theftFrame(ms / THEFT.takeMs, THEFT.takeMs))
    const changes = sequence.filter((frame, i) => frame !== sequence[i - 1])
    expect(changes.slice(0, 4)).toEqual([0, 1, 2, 3])
    expect(changes.length).toBeGreaterThan(10)
    expect(changes.slice(3).every((frame, i) => frame === 3 + (i % 2))).toBe(true)
  })

  it.each(CHARACTER_BODIES)('uses a lower pose in every direction of %s', (body) => {
    const path = new URL(`../../public/assets/atelier/personagens/${body}/corpo.json`, import.meta.url)
    const sheet = JSON.parse(readFileSync(path, 'utf8')) as AsepriteSheet
    const frames = Object.values(sheet.frames)
    const tags = sheet.meta.frameTags.filter((tag) => tag.name.startsWith(THEFT_CYCLE.crop + '-'))
    expect(tags).toHaveLength(8)
    for (const tag of tags) {
      const reach = frames[tag.from + 3]!.spriteSourceSize!.y
      const pull = frames[tag.from + 4]!.spriteSourceSize!.y
      expect(tag.from + 4).toBeLessThanOrEqual(tag.to)
      expect(Math.min(reach, pull)).toBeGreaterThanOrEqual(frames[tag.from]!.spriteSourceSize!.y)
      expect(Math.abs(reach - pull)).toBeLessThanOrEqual(1)
    }
  })
})
