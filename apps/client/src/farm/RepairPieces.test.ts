import { NO_REPAIRS, REPAIR_ID, type GameMap, type RepairsView } from '@ff2/shared'
import { describe, expect, it, vi } from 'vitest'
import { RepairPieces, type RepairPiecesParts } from './RepairPieces'

vi.mock('phaser', () => ({
  default: {
    Geom: { Circle: class {} },
    GameObjects: { Container: class {} },
    Input: { Events: {} },
    Renderer: { WebGL: { RenderNodes: { SubmitterQuad: class {} } } },
  },
}))

/** The station's image as Phaser keeps it: the piece it draws is its name. */
function stationImage() {
  const image = {
    name: 'estacao',
    visible: true,
    scene: { textures: { get: () => undefined } },
    texture: { has: () => false },
    setFrame: () => image,
    setName: (name: string) => Object.assign(image, { name }),
    setVisible: (visible: boolean) => Object.assign(image, { visible }),
  }
  return image
}

function stationOn(view: RepairsView, work?: { repair: 'estacao'; level: number }) {
  const piece = { id: 1, piece: 'estacao', position: { x: 4, y: 5 }, footprint: [] }
  const parts = {
    map: { pieces: [piece] } as unknown as GameMap,
    pieceImages: [stationImage()],
    view: () => view,
    site: { sync: vi.fn(), repairsInProgress: work ? [work] : [] },
    house: { sync: vi.fn() },
    shadows: { replace: vi.fn() },
    secondLevel: () => 0,
    estufaCount: () => 0,
    tappable: vi.fn(),
    reblock: vi.fn(),
  } as unknown as RepairPiecesParts
  return new RepairPieces(parts).looksMended(REPAIR_ID.estacao)
}

describe('the weather station offers Mover', () => {
  it.each([1, 2, 3])('at level %i, with or without a next one', (estacao) => {
    expect(stationOn({ levels: { estacao }, working: null })).toBe(true)
  })

  it('never on its empty site nor while Tio works on it, his last show included', () => {
    expect(stationOn(NO_REPAIRS)).toBe(false)
    expect(stationOn({ levels: { estacao: 1 }, working: REPAIR_ID.estacao })).toBe(false)
    const lastShow = { repair: REPAIR_ID.estacao, level: 1 }
    expect(stationOn({ levels: { estacao: 1 }, working: null }, lastShow)).toBe(false)
  })
})
