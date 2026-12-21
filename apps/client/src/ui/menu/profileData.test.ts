import { expect, test } from 'vitest'
import { albumLines, toolLines } from './profileData'

test('saved tools use each metal and omit rods', () => {
  const rows = toolLines({
    tiers: { enxada: 1, regador: 2, picareta: 3, machado: 0, foice: 0, vara: 1 },
    canCharges: 1,
  })
  expect(rows.map((row) => row.name)).toEqual([
    'Enxada de Bronze',
    'Regador de Prata',
    'Machado de Ferro',
    'Picareta de Ouro',
    'Foice',
  ])
  expect(rows[0]?.icon).toBe('ferramenta-enxada-bronze')
})

test('album shows the recorded catch, sightings, and no unseen species', () => {
  expect(albumLines({ album: {} })).toEqual([])
  const rows = albumLines({
    album: { pacu: { caught: 17, bestCm: 41, bestQuality: 2 }, lambari: { caught: 0, bestCm: 0, bestQuality: 0 } },
  })
  expect(rows).toHaveLength(2)
  expect(rows).toContainEqual({ icon: 'peixe-pacu', name: 'Pacu', detail: '17x  Maior 41 cm', stars: 2 })
  expect(rows).toContainEqual({ icon: 'peixe-lambari', name: 'Lambari', detail: 'Avistado', stars: 0 })
})
