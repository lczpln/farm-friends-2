import { BIOMES } from '@ff2/shared'
import { describe, expect, it } from 'vitest'
import { BIOME_DRAW } from '../../constants/entry'
import { planBiomeDraw } from './biomeDraw'

describe.each(BIOMES)('the draw that lands on %s', (drawn) => {
  const { first, steps, landsAtMs } = planBiomeDraw(drawn)

  it('changes the picture on every tick and once more as it lands', () => {
    const shown = [first, ...steps.map((step) => step.biome), drawn]
    expect(steps).toHaveLength(BIOME_DRAW.spins)
    shown.slice(1).forEach((biome, i) => expect(biome).not.toBe(shown[i]))
  })

  it('ticks slower and lower until it stops', () => {
    const times = [0, ...steps.map((step) => step.atMs), landsAtMs]
    const waits = times.slice(1).map((time, i) => time - times[i]!)
    waits.slice(1).forEach((wait, i) => expect(wait).toBeGreaterThan(waits[i]!))
    const pitches = steps.map((step) => step.semitones)
    pitches.slice(1).forEach((pitch, i) => expect(pitch).toBeLessThan(pitches[i]!))
    expect(pitches.at(-1)).toBeCloseTo(-BIOME_DRAW.tickFall)
  })
})
