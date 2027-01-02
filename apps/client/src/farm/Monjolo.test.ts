import { HOUR_MS, MINUTE_MS, MONJOLO, type ItemStack } from '@ff2/shared'
import { beforeEach, expect, it, vi } from 'vitest'
import { Monjolo } from './Monjolo'

vi.mock('phaser', () => ({ default: {} }))
vi.mock('../world/ItemBalloon', () => ({ ItemBalloon: vi.fn() }))
vi.mock('../ui/kit/FramedProgressBar', () => {
  const bar = { setDepth: () => bar, setVisible: () => bar }
  return {
    FramedProgressBar: vi.fn(function () {
      return bar
    }),
  }
})

beforeEach(() => vi.stubGlobal('window', {}))

const corn = (quality: number, qty: number): ItemStack => ({ itemId: MONJOLO.input, qty, quality })

/** The mill of an owner who has this corn in the Bolsa, or whose fubá is ready at `readyAt`. */
function millWith(inventory: ItemStack[], readyAt?: number) {
  let answer: (command: unknown, outcome: unknown) => void = () => {}
  const doc = { inventory, mill: readyAt === undefined ? undefined : { quality: 0, startedAt: 0, readyAt } }
  const run = vi.fn((_command: unknown) => ({ refusal: null }))
  const session = {
    canWork: true,
    store: { doc, now: () => 0 },
    on: (_event: string, heard: typeof answer) => (answer = heard),
    run,
  }
  const toast = { show: vi.fn(), showCooldown: vi.fn() }
  const fly = vi.fn()
  const audio = { load: () => {}, play: () => {}, playInRow: () => {} }
  const ui = { toast, audio, flying: { fly }, bag: { buttonCentre: () => ({ x: 0, y: 0 }) } }
  const image = { name: 'monjolo_consertado', x: 0, y: 0 }
  const mill = new Monjolo(
    ...([{}, session, ui, {}, image, 1, () => undefined] as never as ConstructorParameters<typeof Monjolo>),
  )
  const showArc = vi.fn()
  return {
    mill,
    run,
    toast,
    fly,
    showArc,
    use: () => mill.use({} as never, { showArc } as never),
    answer: () => answer,
  }
}

it('starts at once with plain corn only, and asks before it takes corn with stars', () => {
  const plain = millWith([corn(0, 5), corn(2, 1)])
  plain.use()
  expect(plain.run).toHaveBeenCalledWith({ type: 'moerMilho', quality: 0 })
  expect(plain.showArc).not.toHaveBeenCalled()

  const starred = millWith([corn(0, 1), corn(2, 5)])
  starred.use()
  expect(starred.run).not.toHaveBeenCalled()
  expect(starred.showArc.mock.calls[0]![1]).toMatchObject([{ cornQuality: 2 }])

  const two = millWith([corn(0, 2), corn(2, 5)])
  two.use()
  expect(two.run).not.toHaveBeenCalled()
  expect(two.showArc.mock.calls[0]![1]).toMatchObject([{ cornQuality: 0 }, { cornQuality: 2 }])

  const none = millWith([corn(0, 1), corn(2, 1)])
  none.use()
  expect(none.run).not.toHaveBeenCalled()
  expect(none.toast.show).toHaveBeenCalledOnce()
})

it('says how long the fubá takes as every other wait does', () => {
  const { mill, use, toast } = millWith([], 3 * HOUR_MS + 5 * MINUTE_MS)
  expect(mill.bubble().caption.text).toBe('3 h 5 min')
  use()
  expect(toast.showCooldown).toHaveBeenCalledWith('Fubá', '3 h 5 min', MONJOLO.product)
})

it("flies the corn from the Bolsa only on the server's yes", () => {
  const { fly, answer } = millWith([])
  answer()({ type: 'moerMilho', quality: 2 }, { refusal: 'locked' })
  expect(fly).not.toHaveBeenCalled()
  answer()({ type: 'moerMilho', quality: 2 }, { refusal: null })
  expect(fly.mock.calls[0]![0]).toBe(MONJOLO.input)
  expect(fly.mock.calls[0]![3]).toBe(MONJOLO.units)
  expect(fly.mock.calls[0]![5]).toMatchObject({ stars: 2 })
})
