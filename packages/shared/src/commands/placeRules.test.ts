import { describe, expect, it } from 'vitest'
import { CollisionGrid } from '../collision/CollisionGrid'
import { FARM_PIECE, ZONE_KIND } from '../constants/reach'
import type { GameMap } from '../maps/GameMap'
import { FARM_COMMAND } from './farmCommand'
import { checkPlace, PLACE_REFUSAL } from './placeRules'

function farmMap(): GameMap {
  const collision = new CollisionGrid(20, 20)
  // A rock inside the field, on cell (6, 6).
  collision.blockPolygon([
    { x: 6, y: 6 },
    { x: 7, y: 6 },
    { x: 7, y: 7 },
    { x: 6, y: 7 },
  ])
  return {
    widthTiles: 20,
    heightTiles: 20,
    collision,
    blockers: [],
    pieces: [
      { id: 1, piece: FARM_PIECE.well, position: { x: 15, y: 15 }, footprint: [] },
      { id: 2, piece: FARM_PIECE.shippingBox, position: { x: 2, y: 15 }, footprint: [] },
      { id: 3, piece: 'mato', position: { x: 12, y: 2 }, footprint: [] },
      { id: 4, piece: FARM_PIECE.chest, position: { x: 2, y: 2 }, footprint: [] },
      { id: 5, piece: FARM_PIECE.mailbox, position: { x: 11, y: 13 }, footprint: [] },
    ],
    spawns: new Map(),
    zones: [
      {
        name: 'horta',
        kind: ZONE_KIND.plot,
        area: [
          { x: 4, y: 4 },
          { x: 10, y: 4 },
          { x: 10, y: 10 },
          { x: 4, y: 10 },
        ],
      },
      {
        name: 'riacho',
        kind: ZONE_KIND.water,
        area: [
          { x: 15, y: 0 },
          { x: 17, y: 0 },
          { x: 17, y: 8 },
          { x: 15, y: 8 },
        ],
      },
    ],
    doors: [],
  }
}

it('checks the current doghouse location before allowing a rename', () => {
  const map = farmMap()
  const doghouse = { id: 6, piece: FARM_PIECE.doghouse, position: { x: 8, y: 4 }, footprint: [] }
  const command = { type: FARM_COMMAND.nameDog, name: 'Pipoca' } as const
  const at = { x: 9, y: 6 }
  expect(checkPlace(map, at, command)).toBe(PLACE_REFUSAL.tooFar)
  map.pieces.push(doghouse)
  expect(checkPlace(map, at, command)).toBeNull()
  doghouse.position.x = 18
  expect(checkPlace(map, at, command)).toBe(PLACE_REFUSAL.tooFar)
})

describe('where a command may happen', () => {
  const map = farmMap()
  const till = (u: number, v: number) => ({ type: FARM_COMMAND.till, u, v }) as const

  it('requires reach of the exact press for filling and collecting, even with another nearby', () => {
    const yard = farmMap()
    yard.pieces = [
      ...yard.pieces,
      { id: 6, piece: 'prensa', position: { x: 4, y: 12 }, footprint: [] },
      { id: 7, piece: 'prensa', position: { x: 15, y: 12 }, footprint: [] },
    ]
    for (const command of [
      { type: FARM_COMMAND.porNaMaquina, placed: 6, itemId: 'leite-vaca', tier: 3 },
      { type: FARM_COMMAND.pegarDaMaquina, placed: 6 },
    ] as const) {
      expect(checkPlace(yard, { x: 4, y: 13 }, command)).toBeNull()
      expect(checkPlace(yard, { x: 15, y: 13 }, command)).toBe(PLACE_REFUSAL.tooFar)
      expect(checkPlace(yard, { x: 2, y: 2 }, { ...command, placed: 4 })).toBe(PLACE_REFUSAL.tooFar)
    }
  })

  it('only hands out mail attachments at the mailbox', () => {
    const claim = { type: FARM_COMMAND.claimOrder, id: 'ana-0-isca-boa' } as const
    expect(checkPlace(map, { x: 11, y: 14 }, claim)).toBeNull()
    expect(checkPlace(map, { x: 1, y: 1 }, claim)).toBe(PLACE_REFUSAL.tooFar)
  })

  it('uses the Baú only standing by it (#410)', () => {
    const store = { type: FARM_COMMAND.guardarNoBau, index: 0 } as const
    expect(checkPlace(map, { x: 2.5, y: 3 }, store)).toBeNull()
    expect(checkPlace(map, { x: 9, y: 2 }, store)).toBe(PLACE_REFUSAL.tooFar)
    expect(checkPlace(map, { x: 9, y: 2 }, { type: FARM_COMMAND.guardarIguais })).toBe(PLACE_REFUSAL.tooFar)
    expect(checkPlace(map, { x: 9, y: 2 }, { type: FARM_COMMAND.aumentarBau })).toBe(PLACE_REFUSAL.tooFar)
  })

  it('works a field cell from beside it', () => {
    expect(checkPlace(map, { x: 5.5, y: 4.6 }, till(5, 5))).toBeNull()
  })

  it('refuses work out of reach, outside the field or under something solid', () => {
    expect(checkPlace(map, { x: 9, y: 9 }, till(5, 5))).toBe(PLACE_REFUSAL.tooFar)
    expect(checkPlace(map, { x: 2.5, y: 2.5 }, till(2, 2))).toBe(PLACE_REFUSAL.notInField)
    expect(checkPlace(map, { x: 6.5, y: 5.5 }, till(6, 6))).toBe(PLACE_REFUSAL.notInField)
  })

  it('gives the server a little slack for a position that arrives late', () => {
    expect(checkPlace(map, { x: 5.5, y: 3.9 }, till(5, 5))).toBe(PLACE_REFUSAL.tooFar)
    expect(checkPlace(map, { x: 5.5, y: 3.9 }, till(5, 5), 0.5)).toBeNull()
  })

  it('fills the can only at the well and ships only at the box', () => {
    const refill = { type: FARM_COMMAND.refill } as const
    const ship = { type: FARM_COMMAND.ship, itemId: 'rabanete', qty: 1, quality: 0 } as const
    expect(checkPlace(map, { x: 14, y: 14 }, refill)).toBeNull()
    expect(checkPlace(map, { x: 5, y: 5 }, refill)).toBe(PLACE_REFUSAL.tooFar)
    expect(checkPlace(map, { x: 3, y: 14 }, ship)).toBeNull()
    expect(checkPlace(map, { x: 14, y: 14 }, ship)).toBe(PLACE_REFUSAL.tooFar)
  })

  it('casts only by the water', () => {
    const cast = { type: FARM_COMMAND.cast } as const
    expect(checkPlace(map, { x: 14, y: 5 }, cast)).toBeNull()
    expect(checkPlace(map, { x: 18.4, y: 4 }, cast)).toBeNull()
    expect(checkPlace(map, { x: 13, y: 5 }, cast)).toBe(PLACE_REFUSAL.tooFar)
    expect(checkPlace(map, { x: 13, y: 5 }, cast, 0.5)).toBeNull()
    expect(checkPlace(map, { x: 5, y: 5 }, cast)).toBe(PLACE_REFUSAL.tooFar)
  })
  it('strikes a wild piece only from beside its foot', () => {
    const cut = { type: FARM_COMMAND.cut, pieceId: 3 } as const
    expect(checkPlace(map, { x: 12, y: 3.5 }, cut)).toBeNull()
    expect(checkPlace(map, { x: 12, y: 5 }, cut)).toBe(PLACE_REFUSAL.tooFar)
    expect(checkPlace(map, { x: 12, y: 3.5 }, { type: FARM_COMMAND.cut, pieceId: 77 })).toBe(PLACE_REFUSAL.tooFar)
  })
})
