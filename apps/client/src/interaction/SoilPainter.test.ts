import { describe, expect, it } from 'vitest'
import { ACTION, type ActionId } from '../constants/interaction'
import { SoilPainter, type Cell } from './SoilPainter'

function painter() {
  const marks: string[] = []
  const tool = new SoilPainter((cell: Cell, action: ActionId) => {
    marks.push(`${action}@${cell.u},${cell.v}`)
    return true
  })
  return { tool, marks }
}

describe('SoilPainter (way 3)', () => {
  it('paints every cell the finger crosses after pressing a bubble, once each, until it lifts', () => {
    const { tool, marks } = painter()
    tool.press(ACTION.till, { u: 5, v: 5 })
    tool.dragOver({ u: 5, v: 6 })
    tool.dragOver({ u: 5, v: 6 })
    tool.dragOver({ u: 6, v: 6 })
    tool.release()
    tool.dragOver({ u: 7, v: 6 })
    expect(marks).toEqual(['till@5,6', 'till@6,6'])
    expect(tool.action).toBeUndefined()
  })

  it('a tap on the bubble marks the tapped cell and holds the tool until "Pronto"', () => {
    const { tool, marks } = painter()
    tool.press(ACTION.water, { u: 2, v: 3 })
    tool.release()
    expect(tool.isHolding).toBe(true)
    expect(tool.paintsOnDrag).toBe(true)
    expect(tool.tap({ u: 4, v: 4 })).toBe(true)
    tool.dragOver({ u: 4, v: 5 })
    tool.release()
    expect(tool.isHolding).toBe(true)
    tool.done()
    expect(tool.tap({ u: 9, v: 9 })).toBe(false)
    expect(marks).toEqual(['water@2,3', 'water@4,4', 'water@4,5'])
  })

  it('does nothing on the ground while idle', () => {
    const { tool, marks } = painter()
    tool.dragOver({ u: 1, v: 1 })
    expect(tool.tap({ u: 1, v: 1 })).toBe(false)
    expect(tool.paintsOnDrag).toBe(false)
    expect(marks).toEqual([])
  })
})
