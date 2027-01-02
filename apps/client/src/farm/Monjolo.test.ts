import { expect, it, vi } from 'vitest'
import { Monjolo } from './Monjolo'

const { balloon } = vi.hoisted(() => {
  const balloon = {
    isUp: false,
    isAside: false,
    raise: () => void (balloon.isUp = true),
    lower: () => void (balloon.isUp = false),
    setHidden: (hidden: boolean) => void (balloon.isAside = hidden),
    setItem: () => {},
    isTappedAt: () => balloon.isUp,
  }
  return { balloon }
})
const bar = vi.hoisted(() => {
  const bar = {
    visible: false,
    setDepth: () => bar,
    setPosition: () => bar,
    setProgress: () => bar,
    setVisible: (visible: boolean) => ((bar.visible = visible), bar),
  }
  return bar
})
vi.mock('../world/ItemBalloon', () => ({
  ItemBalloon: vi.fn(function () {
    return balloon
  }),
}))
vi.mock('../ui/kit/FramedProgressBar', () => ({
  FramedProgressBar: vi.fn(function () {
    return bar
  }),
}))

const READY_AT = 100
const PIECE_ID = 7

/** A mill with fubá that is ready at READY_AT, on the screen of its owner or of a visitor. */
function millSeenBy(who: 'owner' | 'visitor') {
  vi.stubGlobal('window', {})
  balloon.isUp = balloon.isAside = false
  let now = 0
  const job = { startedAt: 0, readyAt: READY_AT }
  const canWork = who === 'owner'
  const session = {
    canWork,
    on: () => {},
    store: { doc: canWork ? { mill: { ...job, quality: 0 } } : {}, now: () => now },
  }
  const image = { active: true, name: 'monjolo_consertado', frame: { name: '' }, setFrame: () => {}, x: 0, y: 0 }
  const scene = { cameras: { main: { worldView: { contains: () => false } } } }
  const parts = [scene, session, { audio: { load: () => {} } }, {}, image, PIECE_ID, () => job]
  const mill = new Monjolo(...(parts as unknown as ConstructorParameters<typeof Monjolo>))
  const at = (time: number, selectedPiece?: number) => {
    now = time
    mill.update(false, selectedPiece)
    return { bar: bar.visible, balloon: balloon.isUp && !balloon.isAside, tap: mill.isReadyAt(0, 0) }
  }
  return at
}

it('shows the mill at work to everyone, but the balloon over the fubá only to its owner', () => {
  const owner = millSeenBy('owner')
  expect(owner(READY_AT - 1)).toEqual({ bar: true, balloon: false, tap: false })
  expect(owner(READY_AT)).toEqual({ bar: false, balloon: true, tap: true })
  expect(owner(READY_AT, PIECE_ID).balloon).toBe(false)

  const visitor = millSeenBy('visitor')
  expect(visitor(READY_AT - 1).bar).toBe(true)
  expect(visitor(READY_AT)).toEqual({ bar: false, balloon: false, tap: false })
})
