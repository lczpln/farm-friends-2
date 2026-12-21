import type Phaser from 'phaser'
import { MOVABLE_FRAMES, PLACED_PIECE_FIRST_ID, CollisionGrid, vec2, type GameMap } from '@ff2/shared'
import { describe, expect, it } from 'vitest'
import { ACTION } from '../constants/interaction'
import { Interactions } from './Interactions'

const MAP_TILES = 12
const plainGround: GameMap = {
  widthTiles: MAP_TILES,
  heightTiles: MAP_TILES,
  collision: new CollisionGrid(MAP_TILES, MAP_TILES),
  blockers: [],
  pieces: [],
  spawns: new Map(),
  zones: [],
  doors: [],
}

describe('Interactions on plain ground', () => {
  it('walks to the middle of the very cell it outlines, wherever in the cell the tap landed', () => {
    const interactions = new Interactions(plainGround, [])
    for (const tapped of [vec2(4.05, 6.95), vec2(4.5, 6.5), vec2(4.95, 6.02)]) {
      const target = interactions.at(tapped, [])
      expect(target.actions).toEqual([ACTION.walk])
      expect(target.outline?.cell).toEqual(vec2(4, 6))
      expect(target.tile).toEqual(vec2(4.5, 6.5))
    }
  })
})

describe('Mover on an owner farm', () => {
  function actions(piece: string, owner = true, id = 1, scenery = false) {
    const position = vec2(4, 5)
    const map = { ...plainGround, pieces: [{ piece, id, position, footprint: [], scenery }] }
    const image = { setInteractive: () => {}, getTopCenter: () => vec2() } as unknown as Phaser.GameObjects.Image
    const interactions = new Interactions(map, [image], ACTION.travel, 0, owner)
    return interactions.at(position, [image]).actions
  }
  it.each(['pinheiro', 'arvore', 'arvore_larga'])('offers an axe for %s only outside the biome scenery', (frame) => {
    expect(actions(frame)).toContain(ACTION.chop)
    expect(actions(frame, true, 1, true)).toEqual([ACTION.walk])
  })
  it('appends Mover only to the owner’s map and placed pieces', () => {
    for (const frame of MOVABLE_FRAMES) {
      expect(actions(frame).at(-1)).toBe(ACTION.move)
      expect(actions(frame, false)).not.toContain(ACTION.move)
    }
    expect(actions('poco')).toEqual([ACTION.walk, ACTION.drawWater, ACTION.move])
    expect(actions('barril')).toEqual([ACTION.walk, ACTION.move])
    expect(actions('fogueira', true, PLACED_PIECE_FIRST_ID)).toEqual([ACTION.walk, ACTION.move, ACTION.storeDecoration])
    expect(actions('fogueira', false, PLACED_PIECE_FIRST_ID)).toEqual([ACTION.walk])
    expect(actions('poco', true, PLACED_PIECE_FIRST_ID)).not.toContain(ACTION.storeDecoration)
    for (const frame of ['porteira', 'placa', 'gravetos', 'caixote_sementes'])
      expect(actions(frame)).not.toContain(ACTION.move)
  })
})
