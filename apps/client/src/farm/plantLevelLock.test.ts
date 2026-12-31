import { FARM_REFUSAL, cropOfSeed, createPlayerDoc, defaultStarterLook, addItem } from '@ff2/shared'
import { describe, expect, it, vi } from 'vitest'

vi.mock('phaser', () => ({
  default: {
    GameObjects: { Container: class {} },
    Renderer: { WebGL: { RenderNodes: { SubmitterQuad: class {} } } },
  },
}))
vi.mock('../world/travel', () => ({ doorOfTarget: () => undefined, fadeToMap: () => {} }))

import { SOUND } from '../constants/audio'
import { ACTION } from '../constants/interaction'
import { FarmTouch } from './touch/FarmTouch'
import type { FarmTouchParts } from './touch/FarmTouchParts'
import { FarmWorkFlow, type FarmWorkParts } from './FarmWorkFlow'

function makeDoc(level: number) {
  const doc = createPlayerDoc({
    id: 'owner',
    look: defaultStarterLook('mulher'),
    farm: { name: 'Sítio', biome: 'campo', world: { x: 0, y: 0 } },
    spawn: { mapId: 'farm', x: 1, y: 1 },
    now: 0,
  })
  doc.inventory = []
  doc.progress.level = level
  addItem(doc.inventory, 'semente-melancia', 2)
  return doc
}

describe('planting level lock refusals (#636)', () => {
  it('explains a locked seed refusal in FarmWorkFlow and avoids spamming across a drag', () => {
    const doc = makeDoc(4)
    const audio = { play: vi.fn() }
    const toast = { show: vi.fn() }
    const work = { pending: [], add: vi.fn(), refuse: vi.fn() }
    const plots = {
      check: vi.fn(() => FARM_REFUSAL.locked),
      energyOfJob: vi.fn(() => 0),
    }
    const flow = new FarmWorkFlow({
      scene: {},
      plots,
      work,
      interactions: { cellInZone: () => true },
      map: { collision: { isBlockedAt: () => false } },
      audio,
      toast,
      store: { doc },
      areas: { current: () => 'one' },
    } as unknown as FarmWorkParts)

    // Single tap: shakes cell mark, plays denied sound, shows explanation.
    expect(flow.markCell({ u: 2, v: 3 }, ACTION.plant, 'semente-melancia', false)).toBe(false)
    expect(work.add).not.toHaveBeenCalled()
    expect(work.refuse).toHaveBeenCalledWith({ u: 2, v: 3 })
    expect(audio.play).toHaveBeenCalledWith(SOUND.denied)
    expect(toast.show).toHaveBeenCalledWith('Plantio libera no nível 5', 'semente-melancia')

    // Drag across multiple cells: each cell shakes its mark, toast does not spam.
    toast.show.mockClear()
    audio.play.mockClear()
    work.refuse.mockClear()
    flow.startGesture()
    expect(flow.markCell({ u: 2, v: 3 }, ACTION.plant, 'semente-melancia', true)).toBe(false)
    expect(flow.markCell({ u: 3, v: 3 }, ACTION.plant, 'semente-melancia', true)).toBe(false)
    expect(work.refuse).toHaveBeenCalledTimes(2)
    expect(toast.show).toHaveBeenCalledTimes(1)
    expect(toast.show).toHaveBeenCalledWith('Plantio libera no nível 5', 'semente-melancia')

    // A new gesture can explain again for another crop's unlock level.
    const carrotLevel = cropOfSeed('semente-cenoura')!.unlockLevel
    flow.startGesture()
    expect(flow.markCell({ u: 4, v: 3 }, ACTION.plant, 'semente-cenoura', true)).toBe(false)
    expect(toast.show).toHaveBeenCalledWith(`Plantio libera no nível ${carrotLevel}`, 'semente-cenoura')
  })

  it('explains a locked seed tap in the plot Plantar picker without equipping, closing or moving', () => {
    const doc = makeDoc(4)
    const audio = { play: vi.fn() }
    const toast = { show: vi.fn() }
    const bag = { close: vi.fn() }
    const bubbles = {
      isOpen: true,
      close: vi.fn(),
      shownOptions: vi.fn(() => [
        {
          action: ACTION.plant,
          iconId: 'semente-melancia',
          seedId: 'semente-melancia',
          count: 2,
          locked: true,
          empty: true,
          caption: { text: 'Nível 5' },
        },
      ]),
      setSeedLocked: vi.fn(),
    }
    const painter = { hold: vi.fn() }
    const chip = { show: vi.fn() }
    const walkTo = vi.fn()
    const touch = new FarmTouch({
      store: { doc },
      session: { canWork: true },
      plots: {},
      playBlocked: () => false,
      audio,
      toast,
      bag,
      bubbles,
      painter,
      chip,
      walkTo,
      player: { position: { x: 1, y: 1 } },
      walker: { stopFollowing: vi.fn() },
      workFlow: { startGesture: vi.fn() },
      bench: () => undefined,
      gardenGate: () => undefined,
      fishing: undefined,
    } as unknown as FarmTouchParts)

    touch.onBubbleRefused({
      target: 'zone:plot',
      action: ACTION.plant,
      tile: { x: 2, y: 3 },
      seedId: 'semente-melancia',
    })
    expect(audio.play).toHaveBeenCalledWith(SOUND.denied)
    expect(toast.show).toHaveBeenCalledWith('Plantio libera no nível 5', 'semente-melancia')
    expect(bubbles.close).not.toHaveBeenCalled()
    expect(painter.hold).not.toHaveBeenCalled()
    expect(chip.show).not.toHaveBeenCalled()
    expect(walkTo).not.toHaveBeenCalled()

    // Defensive holdSeed guard also refuses locked seeds without closing the Bolsa.
    audio.play.mockClear()
    toast.show.mockClear()
    touch.held.holdSeed('semente-melancia')
    expect(audio.play).toHaveBeenCalledWith(SOUND.denied)
    expect(toast.show).toHaveBeenCalledWith('Plantio libera no nível 5', 'semente-melancia')
    expect(bag.close).not.toHaveBeenCalled()
    expect(painter.hold).not.toHaveBeenCalled()

    // Leveling up to 5 refreshes the already open seed picker without reopening the game.
    doc.progress.level = 5
    touch.seeds.refresh()
    expect(bubbles.setSeedLocked).toHaveBeenCalledWith('semente-melancia', false)
  })
})
