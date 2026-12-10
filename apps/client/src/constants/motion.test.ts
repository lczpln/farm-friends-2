import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { PIECE_LOOPS } from './motion'

interface AtlasFrame {
  duration?: number
  pivot?: { x: number; y: number }
}

describe('looping pieces', () => {
  const file = join(dirname(fileURLToPath(import.meta.url)), '../../public/assets/atelier/phaser/pecas.json')
  const frames = (JSON.parse(readFileSync(file, 'utf8')) as { frames: Record<string, AtlasFrame> }).frames

  it.each(Object.entries(PIECE_LOOPS))(
    '%s loops on frames of the pieces atlas, each timed and on a pivot',
    (_piece, loop) => {
      const own = Object.keys(frames).filter((name) => name.startsWith(`${loop} `))
      expect(own.length).toBeGreaterThan(1)
      for (const name of own) {
        expect(frames[name]!.duration).toBeGreaterThan(0)
        expect(frames[name]!.pivot).toBeDefined()
      }
    },
  )
})
