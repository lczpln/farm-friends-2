import { readFileSync } from 'node:fs'
import { CHARACTER_BODIES, THEFT } from '@ff2/shared'
import { describe, expect, it } from 'vitest'
import type { AsepriteSheet } from '../entities/asepriteSheet'
import { THEFT_CYCLE, theftFrame } from './theft'

describe('crop theft pose', () => {
  it('crouches once and stays down through a full bar while waiting for the room', () => {
    const sequence = Array.from({ length: THEFT.takeMs + 1 }, (_, ms) => theftFrame(ms / THEFT.takeMs))
    const changes = sequence.filter((frame, i) => frame !== sequence[i - 1])
    expect(changes.slice(0, 4)).toEqual([0, 1, 2, 3])
    expect(changes.length).toBeGreaterThan(10)
    expect(changes.slice(3).every((frame, i) => frame === 3 + (i % 2))).toBe(true)
  })

  it.each(CHARACTER_BODIES)('uses a lower pose in every direction of %s', (body) => {
    const path = new URL(`../../public/assets/atelier/personagens/${body}.json`, import.meta.url)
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
