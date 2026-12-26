import { describe, expect, it } from 'vitest'
import { OTHERS_FISHING } from '../constants/fishing'
import { NAME_TIMES } from '../constants/nameTags'
import { touches, type Box, type NameBody } from './nameBox'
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
  obstacles: Box[] = []

  run(ms: number, people: readonly NamePerson[], bystanders: readonly NameBody[] = []): Map<string, ShownName> {
    let shown: ShownName[] = []
    for (const end = this.now + ms; this.now < end; this.now += FRAME_MS) {
      this.player = { x: this.player.x + this.stride, y: 0 }
      shown = this.motion.update({
        now: this.now,
        scale: 1,
        people,
        bystanders,
        obstacles: this.obstacles,
        from: this.player,
        still: false,
      })
    }
    return new Map(shown.map((name) => [name.id, name]))
  }
}

const isSeen = (name: ShownName | undefined) => (name?.alpha ?? 0) > 0.95

describe('NameMotion', () => {
  it('is gone from under a rod by the time it is raised', () => {
    const stage = new Stage()
    const ana = person('ana', 0, 40)
    const beto = person('beto', 4, 84)
    expect(isSeen(stage.run(450, [ana, beto]).get('ana'))).toBe(true)
    stage.obstacles = [{ left: -28, right: 28, top: -36, bottom: 0 }]
    const chip = stage.run(OTHERS_FISHING.castLeadMs, [ana, beto]).get('ana')
    expect(chip === undefined || chip.alpha === 0 || !touches(chip.chip, stage.obstacles[0]!)).toBe(true)
  })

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

  it('keeps a name gone until who passed behind it is well past, for they may stop right there', () => {
    const stage = new Stage()
    const ana = person('ana', 0, 40)
    const passing = (x: number) => person('beto', x, 20, { moving: true })
    const justPast = 30 + 24
    expect(isSeen(stage.run(400, [ana, passing(justPast)]).get('ana'))).toBe(true)
    expect(stage.run(200, [ana, passing(0)]).get('ana')?.alpha).toBe(0)
    expect(stage.run(600, [ana, passing(justPast)]).get('ana')?.alpha).toBe(0)
    expect(isSeen(stage.run(600, [ana, passing(100)]).get('ana'))).toBe(true)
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

  it('does not flash a name in a new place while somebody passes there', () => {
    const stage = new Stage()
    const ana = person('ana', 0, 40)
    const behind: NameBody = { ...person('eu', 0, 18), named: 'never' }
    const atHerFeet = person('beto', 0, 70, { moving: true })
    stage.run(400, [ana, atHerFeet])
    for (let i = 0; i < 60; i++) {
      const name = stage.run(FRAME_MS, [ana, atHerFeet], [behind]).get('ana')
      if (name?.under) expect(name.alpha).toBe(0)
    }
    expect(isSeen(stage.run(600, [ana], [behind]).get('ana'))).toBe(true)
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

  it('hides the name of who walks before it lies over another, not while it does', () => {
    const stage = new Stage()
    const ana = person('ana', 0, 40, { speaking: true })
    for (let x = -160; x < 0; x += 2.4) {
      const shown = stage.run(FRAME_MS, [ana, person('beto', x, 40, { moving: true })])
      const [hers, his] = [shown.get('ana')!, shown.get('beto')]
      if (his && touches(his.chip, hers.chip)) expect(his.alpha).toBeLessThan(0.5)
    }
  })

  it('keeps the names on show as the player walks up to somebody whose name found no place', () => {
    const stage = new Stage()
    const crowd = Array.from({ length: 5 }, (_, i) => person(`p${i}`, i * 10, 0, { width: 80 }))
    const onShow = ['p0', 'p2']
    expect([...stage.run(1000, crowd).keys()]).toEqual(onShow)
    stage.stride = 0.7
    expect([...stage.run(960, crowd).keys()]).toEqual(onShow)
    // Somebody far away stops: every place is looked for again.
    stage.stride = 0
    const farAway = person('longe', 900, 0)
    expect([...stage.run(1500, [...crowd, farAway]).keys()]).toEqual([...onShow, 'longe'])
  })

  it('lets a name slide aside before another comes in, so it never blinks', () => {
    const stage = new Stage()
    const standing = [
      person('ana', 8, -29, { width: 40 }),
      person('beto', -31, -18),
      person('caio', -40, 16, { width: 90 }),
    ]
    const before = stage.run(1000, standing)
    expect(before.size).toBe(3)
    const crowd = [...standing, person('duda', 3, 5)]
    for (let i = 0; i < 40; i++) {
      const shown = stage.run(FRAME_MS, crowd)
      for (const { id } of standing) expect(shown.get(id)?.alpha).toBe(1)
    }
    expect(isSeen(stage.run(FRAME_MS, crowd).get('duda'))).toBe(true)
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
