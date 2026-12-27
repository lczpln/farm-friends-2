import type Phaser from 'phaser'
import { describe, it, expect, vi, afterEach } from 'vitest'
import type { GameAudio } from '../audio/GameAudio'
import { CAUSO_MEMORY, type PlayerDoc } from '@ff2/shared'
import { VaneTurn, WHISTLE } from './Saci'
import { SOUND } from '../constants/audio'

class Mark {
  visible = true
  destroyed = false
  constructor(readonly id: string) {}
  setVisible(value: boolean) {
    this.visible = value
    return this
  }
  destroy() {
    this.destroyed = true
  }
  setFrame() {
    return this
  }
  setOrigin() {
    return this
  }
  setDepth() {
    return this
  }
  setPosition() {
    return this
  }
  setScale() {
    return this
  }
  setAlpha() {
    return this
  }
  setRotation() {
    return this
  }
  setFlipX() {
    return this
  }
  setCrop() {
    return this
  }
}
function fixture(still: boolean, seen: string[] = []) {
  vi.stubGlobal('window', { matchMedia: () => ({ matches: still }) })
  const marks: Mark[] = []
  const icons = ['gorro-saci', 'pegada-saci'].map((id, index) => ({ id, index }))
  const scene = {
    cache: { json: { get: () => ({ icons }) } },
    textures: { get: () => ({ getFrameNames: () => ['leaf'] }) },
    time: { now: 0 },
    add: {
      image: (_x: number, _y: number, _key: string, index: number) => {
        const mark = new Mark(icons[index]?.id ?? 'leaf')
        marks.push(mark)
        return mark
      },
    },
  }
  const play = vi.fn()
  const onCap = vi.fn()

  const tale = new VaneTurn(
    { scene, x: 0, y: 0, depth: 1 } as unknown as Phaser.GameObjects.Image,
    { play } as unknown as GameAudio,
    { story: { seen } } as PlayerDoc,
    onCap,
  )
  return {
    tale,
    marks,
    play,
    onCap,
    visible: (id: string) => marks.filter((m) => !m.destroyed && m.visible && m.id === id).length,
  }
}
afterEach(() => vi.unstubAllGlobals())
describe.each([false, true])('Saci with reduced motion = %s', (still) => {
  it('turns, sticks, whistles and only then shows the whirlwind and awards the cap', () => {
    const { tale, marks, play, onCap, visible } = fixture(still)
    tale.inspect()
    expect(play).toHaveBeenCalledWith('balanco', 0)
    expect(tale.update(200, 9, 1) === 9).toBe(still)
    expect(tale.update(60000, 9, 1)).toBe(9)
    tale.inspect()
    if (!still) expect(tale.update(120, 9, 1)).toBe(9)
    expect(tale.update(60000, 9, 1)).toBe(6)
    expect(marks).toHaveLength(0)
    expect(play).not.toHaveBeenCalledWith(WHISTLE, -8)
    tale.inspect()
    expect(tale.update(60000, 5, 1)).toBe(11)
    expect(play).toHaveBeenCalledWith(WHISTLE, -8)
    expect(visible('pegada-saci')).toBe(1)
    expect(visible('leaf')).toBe(0)
    tale.inspect()
    tale.update(1500, 5, 1)
    expect(visible('pegada-saci')).toBeGreaterThan(1)
    expect(visible('leaf') > 0).toBe(!still)
    tale.inspect()
    tale.update(3000, 8, 1)
    expect(visible('gorro-saci')).toBe(1)
    expect(onCap).not.toHaveBeenCalled()
    expect(tale.update(2000, 8, 1)).toBe(8)
    expect(play.mock.calls.filter(([id]) => id === SOUND.windChime)).toHaveLength(1)
    expect(onCap).toHaveBeenCalledTimes(1)
    expect(marks.every((m) => m.destroyed)).toBe(true)
  })
  it('uses the observing player’s album on every vane, including a new room after reload', () => {
    const seen: string[] = []
    const first = fixture(still, seen)
    const second = fixture(still, seen)
    second.tale.inspect()
    second.tale.inspect()
    first.onCap.mockImplementation(() => seen.push(CAUSO_MEMORY.saci))
    for (let n = 0; n < 4; n++) first.tale.inspect()
    first.tale.update(6000, 8, 1)
    expect(seen).toEqual([CAUSO_MEMORY.saci])
    for (const vane of [first, second, fixture(still, [...seen])]) {
      vane.play.mockClear()
      for (let n = 0; n < 6; n++) {
        vane.tale.inspect()
        expect(vane.tale.update(6000, 9, 1)).toBe(9)
      }
      expect(vane.play.mock.calls).toEqual(Array(6).fill(['balanco', 0]))
    }
    const friend = fixture(still)
    for (let n = 0; n < 3; n++) friend.tale.inspect()
    expect(friend.play).toHaveBeenCalledWith(WHISTLE, -8)
  })
})
