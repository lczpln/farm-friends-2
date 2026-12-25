import { describe, expect, it } from 'vitest'
import { NAME_TIMES } from '../constants/nameTags'
import type { NameBody } from './nameBox'
import { NameMotion, type NamePerson, type ShownName } from './NameMotion'

const FRAME_MS = 16

const person = (id: string, x: number, y: number, more: Partial<NamePerson> = {}): NamePerson => ({
  id,
  x,
  y,
  head: 41,
  moving: false,
  named: 'around',
  width: 60,
  height: 16,
  speaking: false,
  tapped: false,
  silent: false,
  ...more,
})

/** Runs the names for a while and answers what shows at the end. */
class Stage {
  private now = 0
  readonly motion = new NameMotion()
  /** Where the local player is, and how far they walk in a frame. */
  player = { x: 0, y: 0 }
  stride = 0

  run(ms: number, people: readonly NamePerson[], bystanders: readonly NameBody[] = []): Map<string, ShownName> {
    let shown: ShownName[] = []
    for (const end = this.now + ms; this.now < end; this.now += FRAME_MS) {
      this.player = { x: this.player.x + this.stride, y: 0 }
      shown = this.motion.update({
        now: this.now,
        scale: 1,
        people,
        bystanders,
        obstacles: [],
        from: this.player,
        still: false,
      })
    }
    return new Map(shown.map((name) => [name.id, name]))
  }
}

const isSeen = (name: ShownName | undefined) => (name?.alpha ?? 0) > 0.95

describe('NameMotion', () => {
  it('fades a name out while somebody walks behind it, and back once they are gone', () => {
    const stage = new Stage()
    const ana = person('ana', 0, 40)
    expect(isSeen(stage.run(400, [ana]).get('ana'))).toBe(true)
    const passing = person('beto', 0, 20, { moving: true })
    expect(stage.run(200, [ana, passing]).get('ana')?.alpha).toBe(0)
    const chip = stage.run(500, [ana]).get('ana')
    expect(isSeen(chip)).toBe(true)
    expect(chip!.under).toBe(false)
  })

  it('makes room for who stops behind a name, and only then', () => {
    const stage = new Stage()
    const ana = person('ana', 0, 40)
    const walking: NameBody = { ...person('eu', 0, 18), named: 'never', moving: true }
    stage.run(400, [ana])
    const plain = stage.run(200, [ana], [walking]).get('ana')
    expect(plain?.chip.bottom).toBe(40 - 41 - 5)
    const moved = stage.run(1000, [ana], [{ ...walking, moving: false }]).get('ana')
    expect(isSeen(moved)).toBe(true)
    expect(moved!.under).toBe(true)
  })

  it('never fades the name of who speaks for a passer-by', () => {
    const stage = new Stage()
    const ana = person('ana', 0, 40, { speaking: true })
    const passing = person('beto', 0, 20, { moving: true })
    expect(isSeen(stage.run(400, [ana, passing]).get('ana'))).toBe(true)
  })

  it('hides the name of who walks while another name would cover its beak', () => {
    const stage = new Stage()
    const ana = person('ana', 0, 40, { speaking: true })
    const behindHerName = person('beto', 0, 24, { moving: true })
    const shown = stage.run(400, [ana, behindHerName])
    expect(isSeen(shown.get('ana'))).toBe(true)
    expect(shown.has('beto')).toBe(false)
  })

  it('keeps the same names while the player walks along a crowd, and favours the nearest once they stop', () => {
    const stage = new Stage()
    const crowd = Array.from({ length: 6 }, (_, i) => person(`p${i}`, i * 14, 0, { width: 100 }))
    const names = (ms: number) => [...stage.run(ms, crowd).keys()]
    expect(names(1000)).toEqual(['p0', 'p1', 'p5'])
    stage.stride = 2.4
    expect(names(960)).toEqual(['p0', 'p1', 'p5'])
    stage.stride = 0
    expect(names(1500)).toEqual(['p0', 'p4', 'p5'])
  })

  it('shows a hidden name at once when its owner is tapped', () => {
    const stage = new Stage()
    const crowd = Array.from({ length: 7 }, (_, i) => person(`p${i}`, i * 18, 0, { width: 100 }))
    const shown = stage.run(1000, crowd)
    const hidden = crowd.find((one) => !shown.has(one.id))!
    const tapped = crowd.map((one) => (one === hidden ? { ...one, tapped: true } : one))
    const wait = NAME_TIMES.looksAgainEvery + NAME_TIMES.fade + FRAME_MS * 2
    expect(isSeen(stage.run(wait, tapped).get(hidden.id))).toBe(true)
  })

  it('does not blink a name back for a gap that lasts a moment', () => {
    const stage = new Stage()
    const ana = person('ana', 0, 0, { moving: true })
    const beto = person('beto', 20, -8)
    expect(stage.run(600, [ana, beto]).has('ana')).toBe(false)
    expect(stage.run(NAME_TIMES.comesBackAfter - 50, [ana]).has('ana')).toBe(false)
    expect(isSeen(stage.run(300, [ana]).get('ana'))).toBe(true)
  })

  it('keeps the names of a standing group still while others come and go', () => {
    const stage = new Stage()
    const group = [person('ana', 0, 0), person('beto', 45, 12), person('caio', -45, 12)]
    const before = stage.run(600, group)
    for (let x = -120; x <= 120; x += 4) stage.run(FRAME_MS * 2, [...group, person('dora', x, -30, { moving: true })])
    const after = stage.run(800, group)
    for (const { id } of group) expect(after.get(id)?.chip).toEqual(before.get(id)?.chip)
  })
})
