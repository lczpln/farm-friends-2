import { describe, expect, it } from 'vitest'
import type { AsepriteSheet } from './asepriteSheet'
import { sheetForCycles } from './sheetCycles'

const FRAME = 50
const frame = (x: number) => ({ frame: { x, y: 0, w: FRAME, h: 80 }, duration: 100 })

/** Two directions of idle (one frame each), then two of chop (two frames each), side by side in one row. */
const sheet: AsepriteSheet = {
  frames: {
    'idle-down 0': frame(0),
    'idle-up 0': frame(50),
    'cortar-down 0': frame(100),
    'cortar-down 1': frame(150),
    'cortar-up 0': frame(200),
    'cortar-up 1': frame(250),
  },
  meta: {
    size: { w: 300, h: 80 },
    frameTags: [
      { name: 'idle-down', from: 0, to: 0 },
      { name: 'idle-up', from: 1, to: 1 },
      { name: 'cortar-down', from: 2, to: 3 },
      { name: 'cortar-up', from: 4, to: 5 },
    ],
    points: [
      { frame: 0, name: 'semente-mao', x: 1, y: 2, front: true },
      { frame: 3, name: 'machado.fio', x: 3, y: 4, front: true },
    ],
    events: [{ tag: 'cortar-down', frame: 3, name: 'hit' }],
  },
}

describe('a character sheet cut to some cycles', () => {
  it('keeps the hammock pose separate from the bed when baking a visitor', () => {
    const poses: AsepriteSheet = {
      frames: { 'deitar-down 0': frame(0), 'deitar-rede-down-left 0': frame(50) },
      meta: {
        size: { w: 100, h: 80 },
        frameTags: [
          { name: 'deitar-down', from: 0, to: 0 },
          { name: 'deitar-rede-down-left', from: 1, to: 1 },
        ],
      },
    }
    expect(Object.keys(sheetForCycles(poses, ['deitar-rede']).sheet.frames)).toEqual(['deitar-rede-down-left 0'])
    expect(Object.keys(sheetForCycles(poses, ['deitar']).sheet.frames)).toEqual(['deitar-down 0'])
  })
  it('keeps the whole sheet when no cycles are named', () => {
    expect(sheetForCycles(sheet, undefined)).toEqual({ sheet, area: { x: 0, y: 0, w: 300, h: 80 } })
  })

  it('keeps only the frames, tags, points and events of those cycles, moved to start at the left edge', () => {
    const { sheet: cut, area } = sheetForCycles(sheet, ['cortar'])
    expect(area).toEqual({ x: 100, y: 0, w: 200, h: 80 })
    expect(cut.meta.size).toEqual({ w: 200, h: 80 })
    expect(Object.keys(cut.frames)).toEqual(['cortar-down 0', 'cortar-down 1', 'cortar-up 0', 'cortar-up 1'])
    expect(cut.frames['cortar-up 1']!.frame.x).toBe(150)
    expect(cut.meta.frameTags).toEqual([
      { name: 'cortar-down', from: 0, to: 1 },
      { name: 'cortar-up', from: 2, to: 3 },
    ])
    expect(cut.meta.points).toEqual([{ frame: 1, name: 'machado.fio', x: 3, y: 4, front: true }])
    expect(cut.meta.events).toEqual([{ tag: 'cortar-down', frame: 1, name: 'hit' }])
  })

  it('cuts a band down the sheet too: cycles in the first band leave the bands below out', () => {
    const banded: AsepriteSheet = {
      frames: {
        'idle-down 0': { frame: { x: 0, y: 0, w: FRAME, h: 80 }, duration: 100 },
        'walk-down 0': { frame: { x: 50, y: 0, w: FRAME, h: 80 }, duration: 100 },
        'cortar-down 0': { frame: { x: 0, y: 80, w: FRAME, h: 80 }, duration: 100 },
      },
      meta: {
        size: { w: 100, h: 160 },
        frameTags: [
          { name: 'idle-down', from: 0, to: 0 },
          { name: 'walk-down', from: 1, to: 1 },
          { name: 'cortar-down', from: 2, to: 2 },
        ],
      },
    }
    const { sheet: cut, area } = sheetForCycles(banded, ['idle', 'walk'])
    expect(area).toEqual({ x: 0, y: 0, w: 100, h: 80 })
    expect(cut.meta.size).toEqual({ w: 100, h: 80 })
    const below = sheetForCycles(banded, ['cortar'])
    expect(below.area).toEqual({ x: 0, y: 80, w: 50, h: 80 })
    expect(below.sheet.frames['cortar-down 0']!.frame).toEqual({ x: 0, y: 0, w: FRAME, h: 80 })
  })
})
