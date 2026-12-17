import { describe, expect, it } from 'vitest'
import { stepInFrom } from './GateArrival'

describe('stepInFrom', () => {
  it('steps from the entrance away from the gate, onto the farm', () => {
    expect(stepInFrom({ x: 12, y: 35.5 }, { x: 12, y: 33 }, 1)).toEqual({ x: 12, y: 32 })
  })

  it('stays at the entrance when it is the gate itself', () => {
    expect(stepInFrom({ x: 4, y: 4 }, { x: 4, y: 4 }, 1)).toEqual({ x: 4, y: 4 })
  })
})
