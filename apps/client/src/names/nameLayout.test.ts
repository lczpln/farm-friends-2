import { describe, expect, it } from 'vitest'
import { faceOf, touches, type NameBody } from './nameBox'
import { chipAt, layOutNames, NO_NAMES, stringAt, type NamedBody, type NameCrowd, type NameLayout } from './nameLayout'

const HEAD = 41

const player = (id: string, x: number, y: number, width = 60, mustShow = false): NamedBody => ({
  id,
  x,
  y,
  head: HEAD,
  moving: false,
  named: 'around',
  width,
  height: 16,
  mustShow,
})
const me = (x: number, y: number): NameBody => ({ id: 'eu', x, y, head: HEAD, moving: false, named: 'never' })

const crowdOf = (names: readonly NamedBody[], others: readonly NameBody[] = [], scale = 1): NameCrowd => ({
  names,
  bodies: [...names, ...others],
  obstacles: [],
  scale,
})

/** Checks what no picture may do: cover a face or another chip, or hang by a string over somebody. */
function expectClean({ names, bodies, scale }: NameCrowd, { spots }: NameLayout): void {
  const drawn = names.filter((name) => spots.has(name.id))
  for (const name of drawn) {
    const spot = spots.get(name.id)!
    const chip = chipAt(name, spot, scale)
    const string = stringAt(name, spot, scale)
    for (const body of bodies) if (body.id !== name.id) expect(touches(chip, faceOf(body))).toBe(false)
    for (const other of drawn) {
      if (other === name) continue
      const box = chipAt(other, spots.get(other.id)!, scale)
      expect(touches(chip, box)).toBe(false)
      if (string) expect(touches(string, box)).toBe(false)
    }
  }
}

describe('layOutNames', () => {
  it('leaves the name of somebody alone right over their head', () => {
    const { spots } = layOutNames(crowdOf([player('ana', 0, 0)], [me(200, 0)]))
    expect(spots.get('ana')).toEqual({ under: false, side: 0, lift: 0 })
  })

  it('takes a name off the face of whoever stands behind, the local player included (#692)', () => {
    const ana = player('ana', 0, 20)
    for (const behind of [me(4, -24), player('beto', 4, -24)]) {
      const names = behind.id === 'eu' ? [ana] : [ana, behind as NamedBody]
      const crowd = crowdOf(names, [me(4, -24)])
      const layout = layOutNames(crowd)
      expect(layout.spots.size).toBe(names.length)
      expectClean(crowd, layout)
    }
  })

  it('shows eight people standing together without covering anybody, near and far from the camera', () => {
    const names = [
      player('joana', -6, -21, 48),
      player('lucia', 48, -14, 72),
      player('pedro', 22, 19, 48),
      player('clara', 64, 16, 100),
      player('beto', -51, 3, 40),
      player('rafael', 45, 80, 56),
      player('bia', -105, -20, 32),
      player('guilherme', 87, -11, 80),
    ]
    const near = crowdOf(names, [me(0, 0)])
    const layout = layOutNames(near)
    expect(layout.spots.size).toBe(names.length)
    expectClean(near, layout)
    const away = crowdOf(
      names.map((name) => ({ ...name, width: name.width * 1.5, height: 24 })),
      [me(0, 0)],
      1.5,
    )
    expectClean(away, layOutNames(away))
  })

  it('never leaves a name where it reads as that of somebody without one', () => {
    // Beto stands right behind Ana and out of the names; a risen or lowered name must keep his head and feet clear.
    const ana = player('ana', 0, 60)
    const beto: NameBody = { ...me(0, 0), id: 'beto', named: 'around' }
    const spot = layOutNames(crowdOf([ana], [beto])).spots.get('ana')
    expect(spot?.under).toBe(true)
  })

  it('hides the least important name when they do not all fit, never one that must show', () => {
    const row = Array.from({ length: 9 }, (_, i) => player(`p${i}`, i * 20, 0, 90))
    const last = { ...row[8]!, mustShow: true }
    const crowd = crowdOf([last, ...row.slice(0, 8)])
    const layout = layOutNames(crowd)
    expect(layout.spots.size).toBeLessThan(9)
    expect(layout.spots.has('p8')).toBe(true)
    expectClean(crowd, layout)
  })

  it('finds a place for who was tapped even squeezed between somebody behind and somebody in front', () => {
    const tapped = player('breno', 0, 0, 48, true)
    const others = [player('aline', -5, -26), player('diana', 5, 26), player('carla', 24, -10)]
    const crowd = crowdOf([tapped, ...others])
    const layout = layOutNames(crowd)
    expect(layout.spots.has('breno')).toBe(true)
    expectClean(crowd, layout)
    const shy = crowdOf([...others, { ...tapped, mustShow: false }])
    expect(layOutNames(shy).spots.has('breno')).toBe(false)
  })

  it('gives up one wide name when that lets two others show', () => {
    const wide = player('wide', 0, 0, 190)
    const wall = (id: string, x: number, y: number): NameBody => ({ ...me(x, y), id })
    const row = [player('a', -40, -4, 70), wide, player('b', 40, -4, 70)]
    // People in front and behind leave a single line over the heads.
    const others = [-60, -20, 20, 60].flatMap((x) => [wall(`f${x}`, x, 44), wall(`t${x}`, x, -62)])
    const { spots } = layOutNames(crowdOf(row, others))
    expect([...spots.keys()].sort()).toEqual(['a', 'b'])
  })

  it('keeps names off what else hangs over the map', () => {
    const ana = player('ana', 0, 0)
    const bar = { left: -40, right: 40, top: -70, bottom: -44 }
    const { spots } = layOutNames({ ...crowdOf([ana]), obstacles: [bar] })
    expect(touches(chipAt(ana, spots.get('ana')!, 1), bar)).toBe(false)
  })

  it('leaves the names on show where they are when somebody else stops by', () => {
    const names = [player('ana', 0, 0), player('beto', 50, 2)]
    const before = layOutNames(crowdOf(names), NO_NAMES)
    const after = layOutNames(crowdOf([...names, player('caio', 100, 4)]), before)
    for (const { id } of names) expect(after.spots.get(id)).toEqual(before.spots.get(id))
    expect(after.spots.size).toBe(3)
  })
})
