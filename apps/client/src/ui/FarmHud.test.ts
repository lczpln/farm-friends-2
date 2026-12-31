import { expect, it, vi } from 'vitest'
import { FarmHud } from './FarmHud'

vi.mock('phaser', () => ({ default: {} }))

it('keeps the open menu in step with the ring as XP lands', () => {
  const doc = { progress: { level: 10, xp: 5, restedXp: 0 } }
  const shown: string[] = []
  const hud = Object.assign(Object.create(FarmHud.prototype) as object, {
    store: { doc },
    restOnItsWay: 0,
    medal: { pulse: () => {}, show: (level: number) => shown.push(`ring ${level}`) },
    menu: { made: { refresh: () => shown.push('menu') } },
  }) as unknown as FarmHud
  hud.pulseLevel()
  expect(shown).toEqual(['ring 10', 'menu'])
})
