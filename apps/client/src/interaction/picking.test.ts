import { CollisionGrid, tileToWorld, vec2, worldToTile, type GameMap } from '@ff2/shared'
import type Phaser from 'phaser'
import { describe, expect, it } from 'vitest'
import { ACTION, GROUND_TARGET } from '../constants/interaction'
import { Interactions } from './Interactions'

const origin = vec2(4.5, 4.5)
const foot = tileToWorld(origin.x, origin.y, vec2())
const tap = (x: number, y: number) => worldToTile(foot.x + x, foot.y + y, vec2())

function field() {
  const map: GameMap = {
    widthTiles: 10,
    heightTiles: 10,
    collision: new CollisionGrid(10, 10),
    blockers: [],
    pieces: [],
    spawns: new Map(),
    zones: [],
    doors: [],
  }
  const picks = new Interactions(map, [])
  // An opaque post surrounded by a large transparent frame. No exact Phaser hit in the margin.
  function add(id: number, piece = 'caixa-correio', depth = 1, scenery = false) {
    const image = {
      x: foot.x,
      y: foot.y,
      rotation: 0,
      displayOriginX: 32,
      displayOriginY: 48,
      width: 64,
      height: 64,
      depth,
      visible: true,
      alpha: 1,
      input: { enabled: true },
      texture: { key: 'test' },
      frame: { name: piece },
      scene: { textures: { getPixelAlpha: (x: number, y: number) => (Math.abs(x - 32) <= 2 && y <= 48 ? 255 : 0) } },
      setInteractive: () => {},
      getTopCenter: () => vec2(foot.x, foot.y - 48),
    } as unknown as Phaser.GameObjects.Image
    picks.addPiece({ id, piece, position: origin, footprint: [], ...(scenery && { scenery }) }, image)
    return image
  }
  return { picks, add, map }
}

describe('World touch targets (#526)', () => {
  it('accepts a near miss at the post and base without claiming transparent corners or neighbouring ground', () => {
    const { picks, add } = field()
    add(1)
    expect(picks.at(tap(5, -12), [])?.pieceId).toBe(1)
    expect(picks.at(tap(4, 4), [])?.pieceId).toBe(1)
    expect(picks.at(tap(25, -20), [])?.target).toBe(GROUND_TARGET)
    expect(picks.at(tap(26, 12), [])?.outline?.cell).toEqual(vec2(5, 4))
  })
  it('excludes scenery pieces from forgiving near-sprite picking', () => {
    const { picks, add } = field()
    const sceneryMailbox = add(1, 'caixa-correio', 1, true)
    expect(picks.at(tap(5, -12), [sceneryMailbox])?.target).toBe(GROUND_TARGET)
    expect(picks.at(tap(4, 4), [])?.target).toBe(GROUND_TARGET)
  })
  it('keeps both nearby posts and the exposed plot selectable', () => {
    const { picks, add, map } = field()
    map.zones.push({ name: 'garden', kind: 'plot', area: [vec2(2, 2), vec2(6, 2), vec2(6, 6), vec2(2, 6)] })
    add(1)
    const board = add(2, 'poco')
    board.x += 24
    expect(picks.at(tap(5, -12), [])?.pieceId).toBe(1)
    expect(picks.at(tap(19, -12), [])?.pieceId).toBe(2)
    expect(picks.at(tap(12, -12), [])?.actions).toContain(ACTION.till)
  })
  it('offers a pickaxe throughout the occupied rock cell, following the current foot', () => {
    const { picks, add } = field()
    add(2, 'rocha_pequena')
    const point = tap(0, 14)
    expect(picks.at(point, [])?.actions).toContain(ACTION.mine)
    const neighbour = vec2(5.5, 4.5)
    expect(picks.at(neighbour, [])?.target).toBe(GROUND_TARGET)
    picks.moveFoot(2, neighbour)
    expect(picks.at(point, [])?.target).toBe(GROUND_TARGET)
    expect(picks.at(neighbour, [])?.actions).toContain(ACTION.mine)
  })
  it('respects front-to-back hits and prefers the front sprite for equally close edges', () => {
    const { picks, add } = field()
    const front = add(1, 'poco', 5)
    const back = add(2)
    const point = tap(5, -12)
    expect(picks.at(point, [front, back])?.pieceId).toBe(1)
    expect(picks.at(point, [back])?.pieceId).toBe(2)
    expect(picks.at(point, [])?.pieceId).toBe(1)
    front.visible = false
    expect(picks.at(point, [])?.pieceId).toBe(2)
    picks.removePiece(2)
    add(3, 'placa')
    expect(picks.at(point, [])?.target).toBe(GROUND_TARGET)
  })
})
