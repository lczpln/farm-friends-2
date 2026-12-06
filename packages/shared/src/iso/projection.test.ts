import { describe, expect, it } from 'vitest'
import { TILE_HALF_HEIGHT, TILE_HALF_WIDTH } from '../constants/world'
import { facingOfTileDelta } from './facing'
import { screenDirectionToTile, tileToWorld, worldToTile } from './projection'
import { vec2 } from './vector'

describe('iso projection', () => {
  it('puts the first tile centre half a tile below the map top corner', () => {
    expect(tileToWorld(0.5, 0.5, vec2())).toEqual({ x: 0, y: TILE_HALF_HEIGHT })
  })

  it('moves one tile along u to the lower right and along v to the lower left', () => {
    expect(tileToWorld(1, 0, vec2())).toEqual({ x: TILE_HALF_WIDTH, y: TILE_HALF_HEIGHT })
    expect(tileToWorld(0, 1, vec2())).toEqual({ x: -TILE_HALF_WIDTH, y: TILE_HALF_HEIGHT })
  })

  it('round-trips world and tile coordinates', () => {
    const world = tileToWorld(7.25, 3.5, vec2())
    const tile = worldToTile(world.x, world.y, vec2())
    expect(tile.x).toBeCloseTo(7.25)
    expect(tile.y).toBeCloseTo(3.5)
  })

  it('turns screen-up into the unit ground direction towards the top corner', () => {
    const direction = screenDirectionToTile(0, -1, vec2())
    expect(direction.x).toBeCloseTo(-Math.SQRT1_2)
    expect(direction.y).toBeCloseTo(-Math.SQRT1_2)
  })

  it('returns zero for no screen input', () => {
    expect(screenDirectionToTile(0, 0, vec2(5, 5))).toEqual({ x: 0, y: 0 })
  })
})

describe('facing', () => {
  it('names the screen direction of a ground movement', () => {
    expect(facingOfTileDelta(1, 1, 'up')).toBe('down')
    expect(facingOfTileDelta(-1, -1, 'down')).toBe('up')
    expect(facingOfTileDelta(1, -1, 'down')).toBe('right')
    expect(facingOfTileDelta(-1, 1, 'down')).toBe('left')
    expect(facingOfTileDelta(1, 0, 'down')).toBe('down-right')
    expect(facingOfTileDelta(0, 1, 'down')).toBe('down-left')
  })

  it('keeps the fallback when not moving', () => {
    expect(facingOfTileDelta(0, 0, 'up-left')).toBe('up-left')
  })
})
