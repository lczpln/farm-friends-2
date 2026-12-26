import type Phaser from 'phaser'
import { TRAIL_MAP, type GameMap, type Biome } from '@ff2/shared'
import { describe, expect, it, vi } from 'vitest'
import { BIOME_SIGN } from '../constants/trail'
import { BiomeSignWatch } from './BiomeSignWatch'
import type { TrailSkies } from './TrailSkies'

const place = vi.fn()
const sky = vi.fn()

vi.mock('./BiomeSign', () => ({
  BiomeSign: class {
    shown?: Biome
    showPlace = place
    show(biome: Biome, weather: unknown) {
      sky(biome, weather)
      this.shown = biome
    }
    hurryAway() {
      this.shown = undefined
    }
    destroy() {}
  },
}))

/** Real zone transitions, with the Phaser clock and the painted plank replaced. */
function crossing() {
  const zones = ['campo', 'rio', 'mata'].map((name, x) => ({
    kind: TRAIL_MAP.biomeZoneKind,
    name,
    area: [
      { x, y: 0 },
      { x: x + 1, y: 0 },
      { x: x + 1, y: 1 },
      { x, y: 1 },
    ],
  }))
  const scene = {
    time: {
      delayedCall(delay: number, show: () => void) {
        const timer = setTimeout(show, delay)
        return { remove: () => clearTimeout(timer) }
      },
    },
  }
  const watch = new BiomeSignWatch(
    scene as unknown as Phaser.Scene,
    { zones } as unknown as GameMap,
    { of: () => ({ rainMm: 3, temperature: 22 }) } as unknown as TrailSkies,
    () => ({ minute: 12 * 60, moonPhase: 'nova' }),
    vi.fn(),
  )
  const enter = (x: number) => watch.update({ x: x + 0.5, y: 0.5 }, Date.now())
  enter(0)
  return { watch, enter }
}

describe('biome sign on the trail (#337)', () => {
  it('shows only the trail at arrival and weather on the next stretch (#519)', () => {
    vi.useFakeTimers()
    try {
      sky.mockClear()
      const { watch, enter } = crossing()
      watch.arrived()
      vi.advanceTimersByTime(BIOME_SIGN.delayMs)
      expect(place).toHaveBeenCalledWith('trail', 'Trilha')
      expect(sky).not.toHaveBeenCalled()
      enter(1)
      vi.advanceTimersByTime(BIOME_SIGN.delayMs)
      expect(sky).toHaveBeenCalledOnce()
      expect(sky).toHaveBeenCalledWith('rio', { icon: 'chuva-dia', text: 'Chuva · 22°' })
    } finally {
      vi.useRealTimers()
    }
  })

  it('cancels an unfinished crossing without spending the sign’s repeat time', () => {
    vi.useFakeTimers()
    try {
      const { watch, enter } = crossing()
      enter(1)
      vi.advanceTimersByTime(BIOME_SIGN.delayMs - 1)
      enter(0)
      vi.advanceTimersByTime(BIOME_SIGN.delayMs)
      expect(watch.shown).toBeUndefined()
      enter(1)
      vi.advanceTimersByTime(BIOME_SIGN.delayMs)
      expect(watch.shown).toBe('rio')
    } finally {
      vi.useRealTimers()
    }
  })

  it('sends the previous sign away before the next drops and cancels the pending one on shutdown', () => {
    vi.useFakeTimers()
    try {
      const { watch, enter } = crossing()
      vi.advanceTimersByTime(BIOME_SIGN.delayMs)
      expect(watch.shown).toBeUndefined()
      enter(1)
      vi.advanceTimersByTime(BIOME_SIGN.delayMs)
      expect(watch.shown).toBe('rio')
      enter(2)
      expect(watch.shown).toBeUndefined()
      expect(BIOME_SIGN.hurryMs).toBeLessThan(BIOME_SIGN.delayMs)
      watch.destroy()
      vi.advanceTimersByTime(BIOME_SIGN.delayMs)
      expect(watch.shown).toBeUndefined()
    } finally {
      vi.useRealTimers()
    }
  })
})
