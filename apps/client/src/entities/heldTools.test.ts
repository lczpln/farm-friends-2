import { describe, expect, it } from 'vitest'
import { DEFAULT_LOOK } from '../constants/character'
import { heldToolsKey, withHeldTools } from './heldTools'

const IRON = { enxada: 0, regador: 0, machado: 0, picareta: 0, vara: 0, foice: 0 }

describe('withHeldTools', () => {
  it('adds each held tool at its tier over what the farmer wears', () => {
    const look = withHeldTools(DEFAULT_LOOK, { ...IRON, regador: 1, machado: 3 })
    expect(look.wearing.slice(0, DEFAULT_LOOK.wearing.length)).toEqual(DEFAULT_LOOK.wearing)
    expect(look.wearing).toContainEqual({ item: 'mao-regador', variant: 'bronze' })
    expect(look.wearing).toContainEqual({ item: 'mao-machado', variant: 'ouro' })
    expect(look.wearing).toContainEqual({ item: 'mao-enxada' })
    expect(look.wearing).toContainEqual({ item: 'mao-picareta' })
  })

  it('keeps the last metal for a tier past it', () => {
    expect(withHeldTools(DEFAULT_LOOK, { ...IRON, enxada: 9 }).wearing).toContainEqual({
      item: 'mao-enxada',
      variant: 'diamante',
    })
  })

  it('changes its key only with a held tool tier', () => {
    expect(heldToolsKey({ ...IRON, foice: 2 })).toBe(heldToolsKey(IRON))
    expect(heldToolsKey({ ...IRON, picareta: 2 })).not.toBe(heldToolsKey(IRON))
  })
})
