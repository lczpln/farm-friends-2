import { EventEmitter } from 'node:events'
import { FARM_PIECE, tileToWorld, vec2, type MapPiece } from '@ff2/shared'
import type Phaser from 'phaser'
import { beforeEach, describe, expect, it } from 'vitest'
import { depthOfFoot, depthOfPiece } from './depth'
import { depthAmong, layPiece, standPiece } from './StandingPieces'

const SIZE = { width: 80, height: 80 }

/** A piece on the ground from corner to corner (tiles), its foot in the middle. */
function pieceOn(u0: number, v0: number, u1: number, v1: number, name = 'vaso-de-flor'): MapPiece {
  const footprint = [vec2(u0, v0), vec2(u1, v0), vec2(u1, v1), vec2(u0, v1)]
  return { id: 1, piece: name, position: vec2((u0 + u1) / 2, (v0 + v1) / 2), footprint }
}

const FENCE = pieceOn(22, 24.95, 23, 25.05)
/** Right before the fence's near end, where its middle lies higher on the screen than the fence's. */
const VASE = pieceOn(22, 25.1, 22.37, 25.47)

describe('pieces standing in a scene', () => {
  let events: EventEmitter
  let scene: Phaser.Scene

  beforeEach(() => {
    events = new EventEmitter()
    scene = { events } as unknown as Phaser.Scene
  })

  function pictureOf(piece: MapPiece): Phaser.GameObjects.Image {
    const foot = tileToWorld(piece.position.x, piece.position.y, vec2())
    const image = Object.assign(new EventEmitter(), {
      scene,
      ...foot,
      ...SIZE,
      displayOriginX: SIZE.width / 2,
      displayOriginY: SIZE.height - 10,
      depth: 0,
      visible: true,
      setDepth: (depth: number) => Object.assign(image, { depth }),
    })
    return image as unknown as Phaser.GameObjects.Image
  }

  function stand(piece: MapPiece, floor?: number): Phaser.GameObjects.Image {
    const image = pictureOf(piece)
    standPiece(image, piece, floor)
    return image
  }

  it('draws the vase before the fence by the next frame, and as before once it is gone', () => {
    const fence = stand(FENCE)
    const vase = stand(VASE)
    expect(vase.depth).toBeLessThan(fence.depth)
    events.emit('preupdate')
    expect(vase.depth).toBeGreaterThan(fence.depth)
    vase.emit('destroy')
    events.emit('postupdate')
    expect(fence.depth).toBe(depthOfPiece(FENCE))
  })

  it('leaves what is carried where its carrier draws it, until it is put down', () => {
    const fence = stand(FENCE)
    const vase = stand(VASE)
    vase.setDepth(1e6)
    stand(pieceOn(2, 2, 3, 3))
    events.emit('preupdate')
    expect(vase.depth).toBe(1e6)
    expect(fence.depth).toBe(depthOfPiece(FENCE))
    standPiece(vase, VASE)
    events.emit('preupdate')
    expect(vase.depth).toBeGreaterThan(fence.depth)
  })

  it('orders by itself what shows again', () => {
    const fence = stand(FENCE)
    const vase = stand(VASE)
    Object.assign(vase, { visible: false })
    events.emit('preupdate')
    expect(fence.depth).toBe(depthOfPiece(FENCE))
    Object.assign(vase, { visible: true })
    events.emit('preupdate')
    expect(vase.depth).toBeGreaterThan(fence.depth)
  })

  it('never mixes a room with the yard, nor moves the gate or what lies on the floor', () => {
    const fence = stand(FENCE)
    const roomVase = stand(VASE, 500_000)
    const gate = stand({ ...VASE, piece: FARM_PIECE.gate })
    const boards = stand(VASE)
    layPiece(boards, 2)
    events.emit('preupdate')
    expect(fence.depth).toBe(depthOfPiece(FENCE))
    expect(roomVase.depth).toBeGreaterThan(500_000)
    expect(gate.depth).toBe(depthOfPiece(VASE))
    expect(boards.depth).toBe(2)
  })

  it('draws whoever walks by before or behind a long piece, at either end of it', () => {
    const feet = (u: number, v: number) => tileToWorld(u, v, vec2())
    const hammock = stand(pieceOn(10, 10, 13, 10.25))
    const inTheRoom = stand(pieceOn(10, 10, 13, 10.25), 500_000)
    events.emit('preupdate')
    const before = feet(10.3, 10.6)
    const behind = feet(12.7, 9.7)
    expect(depthOfFoot(before.y)).toBeLessThan(hammock.depth)
    expect(depthAmong(scene, before)).toBeGreaterThan(hammock.depth)
    expect(depthAmong(scene, before)).toBeLessThan(inTheRoom.depth)
    expect(depthAmong(scene, before, 500_000)).toBeGreaterThan(inTheRoom.depth)
    expect(depthOfFoot(behind.y)).toBeGreaterThan(hammock.depth)
    expect(depthAmong(scene, behind)).toBeLessThan(hammock.depth)
    hammock.setDepth(1e6)
    for (const away of [before, behind, feet(20, 20)]) expect(depthAmong(scene, away)).toBe(depthOfFoot(away.y))
  })

  it('stops with its scene', () => {
    stand(FENCE)
    events.emit('shutdown')
    expect(events.listenerCount('preupdate') + events.listenerCount('postupdate')).toBe(0)
  })
})
