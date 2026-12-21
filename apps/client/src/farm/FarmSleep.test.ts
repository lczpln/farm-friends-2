import { describe, expect, it } from 'vitest'
import { BLANKET_BREATH_MS, SLEEP_MARK } from '../constants/sleep'
import { FarmSleep } from './FarmSleep'

/** Minimal Phaser display list for a room entered with sleep already saved. */
function bedroom() {
  const marks: Mark[] = []
  const mat = { name: 'esteira', x: 80, y: 70, depth: 1, scaleX: 1, setDepth() {} }
  const blanket = {
    name: 'esteira-cobertor_recolhido',
    frame: { name: 'esteira-cobertor_recolhido' },
    setDepth() {},
    setFrame(name: string) {
      this.frame.name = name
    },
  }
  class Mark {
    x = 0
    y = 0
    visible = false
    alpha = 0
    scale = 1
    setDepth() {
      return this
    }
    setVisible(value: boolean) {
      this.visible = value
      return this
    }
    setAlpha(value: number) {
      this.alpha = value
      return this
    }
    setScale(value: number) {
      this.scale = value
      return this
    }
    setPosition(x: number, y: number) {
      this.x = x
      this.y = y
      return this
    }
    setScrollFactor() {
      return this
    }
    setSize() {
      return this
    }
  }
  const scene = {
    add: {
      image() {
        const mark = new Mark()
        marks.push(mark)
        return mark
      },
      rectangle: () => new Mark(),
    },
    cache: { json: { get: () => ({ icons: [{ id: SLEEP_MARK.icon, index: 0 }] }) } },
    cameras: { main: { width: 360, height: 780 } },
    time: { now: 0 },
    tweens: { killTweensOf() {} },
  }
  const player = {
    position: { x: 0, y: 0 },
    sprite: { x: 0, y: 0, anims: {}, setPosition() {} },
    face() {},
    startWork() {},
    endWork() {},
  }
  const energy = { sleep: true }
  const bubbles = { isOpen: false }
  const args = [scene, player, { store: { doc: { energy } } }, bubbles, { load() {} }, [mat, blanket]]
  const bed = new FarmSleep(...(args as unknown as ConstructorParameters<typeof FarmSleep>))
  bed.update()
  return { bed, marks, scene, bubbles, mat, energy, blanket }
}

describe('sleep marks', () => {
  it('restores just one staggered loop anchored to the mat, including when the room scales', () => {
    const { bed, marks, scene, mat, blanket } = bedroom()
    expect(marks).toHaveLength(SLEEP_MARK.count)
    expect(marks.every((m) => m.visible && m.y < mat.y)).toBe(true)
    expect(new Set(marks.map((m) => m.y)).size).toBe(marks.length)
    const start = marks.map((m) => ({ ...m }))
    const cover = blanket.frame.name
    scene.time.now += BLANKET_BREATH_MS / 4
    bed.update()
    expect(marks[0]!.y).toBeLessThan(start[0]!.y)
    expect(marks[0]!.alpha).toBeGreaterThan(start[0]!.alpha)
    expect(marks.at(-1)!.alpha).toBeLessThan(start.at(-1)!.alpha)
    expect(blanket.frame.name).not.toBe(cover)
    scene.time.now = BLANKET_BREATH_MS
    mat.scaleX = 0.5
    mat.x += 10
    bed.update()
    expect(marks).toHaveLength(start.length)
    expect(marks[0]!.x).toBeCloseTo(mat.x + SLEEP_MARK.pillowX * mat.scaleX)
    expect(marks[0]!.scale).toBeCloseTo(start[0]!.scale * mat.scaleX)
  })

  it('hides behind the wake action and clears on a server wake correction', () => {
    const { bed, bubbles, marks, energy } = bedroom()
    bubbles.isOpen = true
    bed.update()
    expect(marks.some((m) => m.visible)).toBe(false)
    bubbles.isOpen = false
    bed.update()
    expect(marks.every((m) => m.visible)).toBe(true)
    energy.sleep = false
    bed.update()
    expect(marks.some((m) => m.visible)).toBe(false)
    expect(bed.resting).toBe(false)
  })
})
