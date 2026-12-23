import { it, vi, expect } from 'vitest'
import { FarmThefts } from './farmThefts'

function farm() {
  const take = vi.fn(() => ({ itemId: 'rabanete', qty: 3, quality: 0 })),
    broadcast = vi.fn(),
    clear = vi.fn()
  const later = vi.fn((_run: () => void, _ms: number) => ({ clear }))
  const thefts = new FarmThefts({
    take,
    broadcast,
    later,
    tell: vi.fn(),
    takeMs: () => 3000,
    refusal: () => null,
  })
  const start = () => thefts.start('visitor', 'Lia', { x: 2, y: 2, area: 'farm' }, 2, 2)
  start()
  return { start, take, broadcast, later, thefts, clear }
}

it('announces one valid start and awards the crop after three seconds', () => {
  const { start, take, broadcast, later } = farm()
  start()
  expect(later).toHaveBeenCalledTimes(1)
  expect(later.mock.calls[0]![1]).toBe(3000)
  expect(broadcast).toHaveBeenCalledOnce()
  expect(broadcast.mock.calls[0]![0]).toMatchObject({ event: 'started', name: 'Lia' })
  expect(take).not.toHaveBeenCalled()
  later.mock.calls[0]![0]()
  expect(take).toHaveBeenCalledOnce()
  expect(broadcast.mock.calls[1]![0]).toMatchObject({ event: 'done', qty: 3, quality: 0 })
})

it('only the owner catching a thief stops the transfer with a caught notice', () => {
  const { thefts, clear, broadcast, take, later } = farm()
  expect(thefts.caught('visitor')).toBe(true)
  expect(clear).toHaveBeenCalledOnce()
  expect(broadcast.mock.calls[1]![0].event).toBe('caught')
  later.mock.calls[0]![0]()
  expect(take).not.toHaveBeenCalled()
})

it('keeps both thefts on identical coordinates isolated by area through completion and interruption', () => {
  const { thefts, broadcast, later } = farm()
  thefts.start('other', 'Sol', { x: 2, y: 2, area: 'estufa' }, 2, 2)
  expect(later).toHaveBeenCalledTimes(2)
  later.mock.calls[1]![0]()
  thefts.left('visitor')
  expect(broadcast.mock.calls.map(([event]) => [event.event, event.area])).toEqual([
    ['started', 'farm'],
    ['started', 'estufa'],
    ['done', 'estufa'],
    ['stopped', 'farm'],
  ])
})
