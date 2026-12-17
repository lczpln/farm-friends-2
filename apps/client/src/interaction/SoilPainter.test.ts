import { describe, expect, it } from 'vitest'
import { ACTION, type ActionId } from '../constants/interaction'
import { SoilPainter, type Cell } from './SoilPainter'

/** The field is the cells with u below FIELD_EDGE; marking it always succeeds unless a cell needs nothing. */
const FIELD_EDGE = 10

function painter(needsWork: (cell: Cell) => boolean = () => true) {
  const marks: string[] = []
  const tool = new SoilPainter(
    (cell: Cell, action: ActionId) => {
      if (cell.u >= FIELD_EDGE || !needsWork(cell)) return false
      marks.push(`${action}@${cell.u},${cell.v}`)
      return true
    },
    (cell: Cell) => cell.u < FIELD_EDGE,
  )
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
    expect(tool.tap({ u: 4, v: 4 })).toBe('marked')
    tool.dragOver({ u: 4, v: 5 })
    tool.release()
    expect(tool.isHolding).toBe(true)
    tool.done()
    expect(tool.tap({ u: 9, v: 9 })).toBe('none')
    expect(marks).toEqual(['water@2,3', 'water@4,4', 'water@4,5'])
  })

  it('does nothing on the ground while idle', () => {
    const { tool, marks } = painter()
    tool.dragOver({ u: 1, v: 1 })
    expect(tool.tap({ u: 1, v: 1 })).toBe('none')
    expect(tool.paintsOnDrag).toBe(false)
    expect(marks).toEqual([])
  })

  it('a tap where the tool can never work puts it down; one where it only needs nothing now keeps it', () => {
    const watered = { u: 3, v: 3 }
    const { tool, marks } = painter((cell) => cell.u !== watered.u || cell.v !== watered.v)
    tool.press(ACTION.water, { u: 2, v: 2 })
    tool.release()
    expect(tool.tap(watered)).toBe('marked')
    expect(tool.isHolding).toBe(true)
    // A drag that wanders out of the field keeps the tool: only a tap puts it away.
    tool.dragOver({ u: FIELD_EDGE + 1, v: 2 })
    expect(tool.isHolding).toBe(true)
    expect(tool.tap({ u: FIELD_EDGE + 2, v: 2 })).toBe('putDown')
    expect(tool.isHolding).toBe(false)
    expect(tool.paintsOnDrag).toBe(false)
    expect(tool.tap({ u: 4, v: 4 })).toBe('none')
    expect(marks).toEqual(['water@2,2'])
  })

  it('tells drag painting apart from single taps so tilled cells can be skipped silently on drag', () => {
    const calls: { u: number; v: number; fromDrag: boolean | undefined }[] = []
    const tool = new SoilPainter(
      (cell, _action, _seedId, fromDrag) => {
        calls.push({ u: cell.u, v: cell.v, fromDrag })
        return cell.u !== 3
      },
      (cell) => cell.u < FIELD_EDGE,
    )
    tool.press(ACTION.till, { u: 2, v: 2 })
    tool.release()
    tool.tap({ u: 3, v: 2 })
    tool.dragOver({ u: 3, v: 2 })
    tool.dragOver({ u: 4, v: 2 })
    expect(calls).toEqual([
      { u: 2, v: 2, fromDrag: false },
      { u: 3, v: 2, fromDrag: false },
      { u: 3, v: 2, fromDrag: true },
      { u: 4, v: 2, fromDrag: true },
    ])
  })

  it('holds a tree seed taken from the Bolsa: nothing is marked until a cell is tapped (#150)', () => {
    const { tool, marks } = painter()
    tool.hold(ACTION.plantTree, 'semente-arvore')
    expect(tool.isHolding).toBe(true)
    expect(marks).toEqual([])
    expect(tool.tap({ u: 4, v: 4 })).toBe('marked')
    expect(tool.seedId).toBe('semente-arvore')
    expect(marks).toEqual(['plant-tree@4,4'])
  })
})
