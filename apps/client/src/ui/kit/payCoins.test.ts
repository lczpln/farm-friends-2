import { describe, expect, it, vi } from 'vitest'
import { SOUND } from '../../constants/audio'
import { COIN_ICON, MONEY_FLIGHT } from '../../constants/ui'
import { payFee } from './payCoins'

vi.mock('./FlyingIcons', () => ({ FlyingIcons: class {}, DEFAULT_FLIGHT: {} }))

function setup() {
  const fly = vi.fn()
  const coin = { x: 40, y: 10 }
  const hud = { coinCentre: () => coin, showChange: vi.fn(), pulseCoin: vi.fn() }
  const audio = { playInRow: vi.fn() }
  const parts = { flying: { fly }, hud, audio } as unknown as Parameters<typeof payFee>[0]
  return { parts, fly, hud, audio, coin }
}

describe('a fee paid to a villager', () => {
  it('flies out of the balance and follows the person, sounding on landing', () => {
    const { parts, fly, hud, audio, coin } = setup()
    let head = { x: 50, y: 70 }
    payFee(parts, 200, () => head)
    expect(hud.showChange).toHaveBeenCalledWith(-200)
    expect(hud.pulseCoin).toHaveBeenCalledOnce()
    expect(fly).toHaveBeenCalledWith(COIN_ICON, coin, expect.any(Function), 4, expect.any(Function), MONEY_FLIGHT)
    const [, , to, , land] = fly.mock.calls[0]!
    head = { x: 60, y: 80 }
    expect(to()).toEqual(head)
    expect(audio.playInRow).not.toHaveBeenCalled()
    land()
    expect(audio.playInRow).toHaveBeenCalledWith(SOUND.coin)
  })

  it('shows nothing for a waived fee or an already settled receipt', () => {
    const { parts, fly, hud } = setup()
    payFee(parts, 0, () => undefined)
    expect(hud.showChange).not.toHaveBeenCalled()
    expect(hud.pulseCoin).not.toHaveBeenCalled()
    expect(fly).not.toHaveBeenCalled()
  })
})
