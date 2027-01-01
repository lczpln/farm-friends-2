import { readdirSync, readFileSync } from 'node:fs'
import { FARM_MAP_FILES, gatePieces, loadTiledMap, tileToWorld, vec2, type MapPiece, type TiledMap } from '@ff2/shared'
import { describe, expect, it } from 'vitest'
import { DEPTH } from '../constants/depth'
import { FARMER_BODY_HEIGHT_PX } from '../constants/render'
import { crossesBody, depthOfFoot, depthOfPiece, pieceSortY, sortYOfDepth } from './depth'

const MAPS_DIR = new URL('../../../../maps/', import.meta.url)

const FARM_MAPS = FARM_MAP_FILES.map((name) => `${name}.tmj`)

const piece = (footprint: MapPiece['footprint']): MapPiece => ({
  id: 1,
  piece: 'forja',
  position: vec2(10, 10),
  footprint,
})

describe('piece depth', () => {
  it('sorts a piece without a footprint at its foot', () => {
    expect(pieceSortY(piece([]))).toBe(tileToWorld(10, 10, vec2()).y)
  })

  it('sorts a piece at the middle of its footprint, even when its foot is off the middle', () => {
    const footprint = [vec2(10, 10), vec2(13, 10), vec2(13, 11), vec2(10, 11)]
    expect(pieceSortY(piece(footprint))).toBe(tileToWorld(11.5, 10.5, vec2()).y)
    // A farmer just behind the lean-to (in front of the foot, behind the footprint's middle) draws behind it.
    const farmerY = tileToWorld(10.5, 10.2, vec2()).y
    expect(farmerY).toBeGreaterThan(tileToWorld(10, 10, vec2()).y)
    expect(farmerY).toBeLessThan(pieceSortY(piece(footprint)))
  })

  it('hangs the Bonfim ribbons in front of the gate piece they are tied to, on every farm map', () => {
    for (const file of FARM_MAPS) {
      const map = loadTiledMap(JSON.parse(readFileSync(new URL(file, MAPS_DIR), 'utf8')) as TiledMap)
      const gates = gatePieces(map)
      expect(gates, file).not.toHaveLength(0)
      for (const gate of gates) {
        const ribbons = { ...piece([]), piece: 'fitas-do-bonfim', position: gate.position }
        expect(depthOfPiece(ribbons), file).toBeGreaterThan(depthOfPiece(gate))
      }
    }
  })

  it('lays every footbridge of the maps under whoever walks over it', () => {
    const bridges = readdirSync(MAPS_DIR)
      .filter((file) => file.endsWith('.tmj'))
      .flatMap((file) => {
        const map = loadTiledMap(JSON.parse(readFileSync(new URL(file, MAPS_DIR), 'utf8')) as TiledMap)
        return map.pieces.filter(({ piece }) => piece.startsWith('ponte')).map((piece) => ({ file, piece }))
      })
    // The Morro crosses its stream on a whole bridge of its own, not on the half that leaves the farm (#275).
    expect(bridges.find(({ file }) => file === 'morro.tmj')?.piece.piece).toBe('ponte_inteira')
    for (const { piece } of bridges) expect(depthOfPiece(piece)).toBe(DEPTH.flatPieces)
  })

  it('tells a mark on the ground that would be painted over somebody from one beside, before or behind them', () => {
    const foot = vec2(100, 100)
    const mark = { width: 64, height: 32 }
    expect(crossesBody({ left: 68, top: 84, ...mark }, foot)).toBe(true)
    // Behind them, but their body stands over it.
    expect(crossesBody({ left: 68, top: 60, ...mark }, foot)).toBe(true)
    expect(crossesBody({ left: 120, top: 84, ...mark }, foot)).toBe(false)
    expect(crossesBody({ left: 68, top: 100, ...mark }, foot)).toBe(false)
    expect(crossesBody({ left: 68, top: 100 - FARMER_BODY_HEIGHT_PX - 32, ...mark }, foot)).toBe(false)
  })

  it('reads back the sort y from a depth', () => {
    expect(sortYOfDepth(depthOfFoot(123))).toBe(123)
  })
})
