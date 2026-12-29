import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import type Phaser from 'phaser'
import {
  ATELIER_TILESET_DIR,
  BUILD_FRAME,
  BUILD_ID,
  buildTrailMap,
  gateDoorOf,
  doorCentre,
  GroundTileset,
  MOVABLE_FRAMES,
  PLACED_PIECE_FIRST_ID,
  CollisionGrid,
  loadTiledMap,
  TRAIL_GATE_KIND,
  TRAIL_PIECE,
  vec2,
  type GameMap,
  type GroundTilesetData,
  type TiledMap,
  type TilesetFile,
  type TrailGate,
} from '@ff2/shared'
import { describe, expect, it, vi } from 'vitest'
import { ACTION, GROUND_TARGET } from '../constants/interaction'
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

function stubImage() {
  return {
    visible: true,
    setInteractive: vi.fn(),
    getTopCenter: () => vec2(),
  } as unknown as Phaser.GameObjects.Image & { setInteractive: ReturnType<typeof vi.fn> }
}

describe('Interactions on plain ground', () => {
  it('walks to the middle of the very cell it outlines, wherever in the cell the tap landed', () => {
    const interactions = new Interactions(plainGround, [])
    for (const tapped of [vec2(4.05, 6.95), vec2(4.5, 6.5), vec2(4.95, 6.02)]) {
      const target = interactions.at(tapped, [])
      expect(target?.actions).toEqual([ACTION.walk])
      expect(target?.outline?.cell).toEqual(vec2(4, 6))
      expect(target?.tile).toEqual(vec2(4.5, 6.5))
    }
  })

  it('offers no movement target on blocked ground while keeping adjacent open tiles walkable', () => {
    const collision = new CollisionGrid(MAP_TILES, MAP_TILES)
    collision.blockPolygon([vec2(4.1, 5.1), vec2(4.9, 5.1), vec2(4.9, 5.9), vec2(4.1, 5.9)])
    const interactions = new Interactions({ ...plainGround, collision }, [])
    expect(interactions.at(vec2(4.5, 5.5), [])).toBeUndefined()
    expect(interactions.at(vec2(5.5, 5.5), [])?.target).toBe(GROUND_TARGET)
  })
})

describe('Mover on an owner farm', () => {
  function actions(piece: string, owner = true, id = 1, scenery = false) {
    const position = vec2(4, 5)
    const map = { ...plainGround, pieces: [{ piece, id, position, footprint: [], scenery }] }
    const image = stubImage()
    const interactions = new Interactions(map, [image], ACTION.travel, 0, owner)
    return interactions.at(position, [image])?.actions
  }
  it.each(['pinheiro', 'arvore', 'arvore_larga'])('offers an axe for %s only outside the biome scenery', (frame) => {
    expect(actions(frame)).toContain(ACTION.chop)
    expect(actions(frame, true, 1, true)).toEqual([ACTION.walk])
  })
  it('appends Mover only to the owner’s map and placed pieces', () => {
    for (const frame of MOVABLE_FRAMES) {
      expect(actions(frame)?.at(-1)).toBe(ACTION.move)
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

describe("The player's own horse behind a piece (#888)", () => {
  const mount = { target: 'horse', anchor: vec2(), tile: vec2(4, 5), actions: [ACTION.dismount] }

  it('takes the tap from a building with nothing to do at it, never from a piece with actions of its own', () => {
    const position = vec2(4, 5)
    const tapped = (piece: string) => {
      const image = stubImage()
      const map = { ...plainGround, pieces: [{ piece, id: 1, position, footprint: [], scenery: false }] }
      const interactions = new Interactions(map, [image])
      interactions.loose = { under: () => undefined, ownBehind: () => mount, nearest: () => undefined }
      return interactions.at(position, [image])
    }
    // One that takes no taps here (a villager's home), and one that only lets the player walk there.
    expect(tapped('forja')).toBe(mount)
    expect(tapped(BUILD_FRAME[BUILD_ID.workbench])).toBe(mount)
    expect(tapped('poco')?.actions).toContain(ACTION.drawWater)
  })
})

describe('Ribbons tied to the gate', () => {
  it('still offer the way out through the gate they cover, then their own actions', () => {
    const area = [vec2(4, 5), vec2(6, 5), vec2(6, 6), vec2(4, 6)]
    const door = { name: 'porteira', targetMap: 'trilha', targetSpawn: 'casa', area }
    const position = vec2(4.5, 5.5)
    const pieces = [{ piece: 'fitas-do-bonfim', id: PLACED_PIECE_FIRST_ID, position, footprint: [] }]
    const image = stubImage()
    const interactions = new Interactions({ ...plainGround, doors: [door], pieces }, [image], ACTION.travel, 0, true)
    expect(interactions.at(position, [image])).toMatchObject({
      target: 'door:porteira',
      actions: [ACTION.walk, ACTION.travel, ACTION.move, ACTION.storeDecoration],
      pieceId: PLACED_PIECE_FIRST_ID,
    })
  })

  it('are outlined with the whole gate in one rim under them all, for who may not touch them too', () => {
    const area = [vec2(4, 5), vec2(6, 5), vec2(6, 6), vec2(4, 6)]
    const door = { name: 'porteira', targetMap: 'trilha', targetSpawn: 'casa', area }
    const [gate, ribbons] = [stubImage(), stubImage()]
    Object.assign(gate, { depth: 10 })
    Object.assign(ribbons, { depth: 11 })
    const position = vec2(4.5, 5.5)
    const pieces = [{ piece: 'porteira', id: 1, position, footprint: [] }]
    const interactions = new Interactions({ ...plainGround, doors: [door], pieces }, [gate])
    interactions.addPiece({ piece: 'fitas-do-bonfim', id: -1, position, footprint: [] }, ribbons)
    const outline = () => interactions.at(position, [gate])?.outline
    expect(outline()).toEqual({ images: [gate, ribbons], baseDepth: 10 })
    interactions.removePiece(-1)
    expect(outline()).toEqual({ images: [gate], baseDepth: 10 })
  })
})

describe('Scenery copies of functional props (#650, #640)', () => {
  it.each([
    ['caixote', ACTION.ship],
    ['caixa-correio', ACTION.letters],
  ])(
    'keeps a functional %s interactive while making a scenery copy unselectable and unwalkable beneath',
    (frame, expectedAction) => {
      const collision = new CollisionGrid(MAP_TILES, MAP_TILES)
      const functionalFootprint = [vec2(2.1, 5.1), vec2(2.9, 5.1), vec2(2.9, 5.9), vec2(2.1, 5.9)]
      const sceneryFootprint = [vec2(8.1, 5.1), vec2(8.9, 5.1), vec2(8.9, 5.9), vec2(8.1, 5.9)]
      collision.blockPolygon(functionalFootprint)
      collision.blockPolygon(sceneryFootprint)
      const map: GameMap = {
        ...plainGround,
        collision,
        pieces: [
          { id: 1, piece: frame, position: vec2(2.5, 5.5), footprint: functionalFootprint },
          { id: 2, piece: frame, position: vec2(8.5, 5.5), footprint: sceneryFootprint, scenery: true },
        ],
      }
      const functionalImage = stubImage()
      const sceneryImage = stubImage()
      const interactions = new Interactions(map, [functionalImage, sceneryImage], ACTION.travel, 0, true)

      expect(functionalImage.setInteractive).toHaveBeenCalledTimes(1)
      expect(sceneryImage.setInteractive).not.toHaveBeenCalled()

      const functionalHit = interactions.at(vec2(2.5, 5.5), [functionalImage])
      expect(functionalHit?.pieceId).toBe(1)
      expect(functionalHit?.actions).toContain(expectedAction)
      expect(interactions.nearest(vec2(2.5, 6.2))?.pieceId).toBe(1)

      expect(interactions.at(vec2(8.5, 5.5), [sceneryImage])).toBeUndefined()
      expect(interactions.at(vec2(8.5, 5.5), [])).toBeUndefined()
      expect(interactions.nearest(vec2(8.5, 6.2))).toBeUndefined()

      const openBeside = interactions.at(vec2(9.5, 5.5), [])
      expect(openBeside?.target).toBe(GROUND_TARGET)
      expect(openBeside?.actions).toEqual([ACTION.walk])
    },
  )

  it('serializes decorative crates as scenery in mine and village maps while keeping real farm and village props interactive', () => {
    const loadMap = (file: string) =>
      loadTiledMap(JSON.parse(readFileSync(resolve(process.cwd(), 'maps', file), 'utf8')) as TiledMap)

    for (const file of ['mina-1.tmj', 'mina-2.tmj']) {
      const map = loadMap(file)
      const crates = map.pieces.filter((piece) => piece.piece === 'caixote')
      expect(crates.length).toBeGreaterThan(0)
      expect(crates.every((piece) => piece.scenery === true)).toBe(true)
      const carts = map.pieces.filter((piece) => piece.piece === 'mina-cacamba')
      expect(carts).toHaveLength(1)
      expect(carts[0]!.scenery).toBeUndefined()
    }

    const village = loadMap('vila.tmj')
    const villageCrates = village.pieces.filter((piece) => piece.piece === 'caixote')
    expect(villageCrates.length).toBeGreaterThan(0)
    expect(villageCrates.every((piece) => piece.scenery === true)).toBe(true)
    const donationBox = village.pieces.find((piece) => piece.piece === 'caixa-doacao')
    expect(donationBox).toBeDefined()
    expect(donationBox?.scenery).toBeUndefined()

    const farm = loadMap('farm.tmj')
    expect(farm.pieces.find((piece) => piece.piece === 'caixote')?.scenery).toBeUndefined()
    expect(farm.pieces.find((piece) => piece.piece === 'caixa-correio')?.scenery).toBeUndefined()
  })

  it('keeps Trail gate mailboxes unselectable for own, friend and suggested gates while gates and road still work (#640)', () => {
    const readJson = <T>(path: string) => JSON.parse(readFileSync(resolve(process.cwd(), path), 'utf8')) as T
    const groundTileset = new GroundTileset(
      readJson<GroundTilesetData>('apps/client/public/assets/atelier/tiles/chao.json'),
    )
    const tilesets = {
      ground: readJson<TilesetFile>(`maps/${ATELIER_TILESET_DIR}/chao.tsj`),
      pieces: readJson<TilesetFile>(`maps/${ATELIER_TILESET_DIR}/pecas.tsj`),
    }
    const gates: TrailGate[] = [
      {
        kind: TRAIL_GATE_KIND.own,
        farm: 'own-farm',
        owner: 'Ana',
        biome: 'campo',
        createdAt: 0,
        online: false,
      },
      {
        kind: TRAIL_GATE_KIND.friend,
        farm: 'friend-farm',
        owner: 'Bia',
        biome: 'serra',
        createdAt: 1,
        online: false,
      },
      {
        kind: TRAIL_GATE_KIND.neighbour,
        farm: 'other-farm',
        owner: 'Caio',
        biome: 'mata',
        createdAt: 2,
        online: false,
      },
    ]
    const map = loadTiledMap(buildTrailMap(gates, tilesets, groundTileset))
    const images = map.pieces.map(() => stubImage())
    const interactions = new Interactions(map, images)

    const mailboxes = map.pieces
      .map((piece, index) => ({ piece, image: images[index]! }))
      .filter(({ piece }) => piece.piece === TRAIL_PIECE.mailbox)
    expect(mailboxes).toHaveLength(3)
    for (const { piece, image } of mailboxes) {
      expect(piece.scenery).toBe(true)
      expect(piece.footprint.length).toBeGreaterThan(0)
      expect(map.collision.isBlockedAt(piece.position.x, piece.position.y)).toBe(true)
      expect(image.setInteractive).not.toHaveBeenCalled()
      expect(interactions.at(piece.position, [image])).toBeUndefined()
      expect(interactions.at(piece.position, [])).toBeUndefined()
      // Standing on the open grass right beside the mailbox must never target the mailbox via keyboard nearest.
      const near = interactions.nearest(vec2(piece.position.x + 1, piece.position.y + 0.5))
      expect(near?.pieceId).not.toBe(piece.id)
      expect(near?.target).not.toBe('piece:caixa-correio')
    }

    const homeDoor = map.doors.find((door) => door.name === gateDoorOf('own-farm'))!
    const homeCentre = doorCentre(homeDoor)
    expect(interactions.at(homeCentre, [])?.actions).toContain(ACTION.travel)
    expect(interactions.at(vec2(homeCentre.x, homeCentre.y + 2), [])?.target).toBe(GROUND_TARGET)
  })
})
