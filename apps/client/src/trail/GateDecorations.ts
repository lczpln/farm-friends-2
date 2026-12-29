import {
  doorAt,
  gateDoorOf,
  TRAIL_PIECE,
  type GameMap,
  type GateDecorations as Worn,
  type MapPiece,
  type TrailGate,
  type Vec2,
} from '@ff2/shared'
import type { Room } from '@colyseus/sdk'
import type Phaser from 'phaser'
import type { GameAudio } from '../audio/GameAudio'
import { CONFETTI_PIECE } from '../constants/gateDecorations'
import { stand } from '../edit/MoveView'
import { DecorationMotion } from '../farm/DecorationMotion'
import { GateConfetti } from '../farm/GateConfetti'
import type { Interactions } from '../interaction/Interactions'
import type { GroundShadows } from '../world/GroundShadows'
import { addPieceImage } from '../world/PieceLayer'
import type { DrawnSky } from '../world/SkyWatch'
import { windKmh } from '../world/weatherLook'
import type { WorldLighting } from '../world/WorldLighting'

export interface GateDecorationsParts {
  scene: Phaser.Scene
  room: Room
  map: GameMap
  /** Every gate on the trail, the ones raised since too. */
  gates: () => readonly TrailGate[]
  lighting: WorldLighting
  audio: GameAudio
  shadows: GroundShadows
  /** A tap on the gate outlines what it wears with it. */
  interactions: Interactions
  /** The scene's lists of what stands on the map. */
  lists: { added: (image: Phaser.GameObjects.Image) => void; removed: (image: Phaser.GameObjects.Image) => void }
}

/** What one gate wears on screen, and the words of the room it was drawn from. */
interface Dressed {
  told: string | undefined
  pieces: DecorationMotion[]
}

/**
 * What each farm's gate wears, on its gate out here too (Lucas 2026-12-29): drawn, moved and lit as on the farm, and
 * changed before the eyes of who walks by when the owner changes it at home.
 */
export class GateDecorations {
  private readonly dressed = new Map<string, Dressed>()
  /** Not pieces of the map: their ids go down from zero, where the map has none. */
  private lastId = 0
  private readonly confetti: GateConfetti

  constructor(private readonly parts: GateDecorationsParts) {
    this.confetti = new GateConfetti(parts.scene, 'trail')
    parts.scene.events.once('shutdown', () => {
      for (const { pieces } of this.dressed.values()) for (const piece of pieces) piece.dispose()
    })
  }

  /** Once a frame, after the light: where the farmer stands (tiles), the server's time and the sky over the view. */
  update(deltaMs: number, now: number, listener: Vec2, { reading }: Pick<DrawnSky, 'reading'>): void {
    const view = this.parts.scene.cameras.main.worldView
    const wind = reading ? windKmh(reading) : 0
    for (const { farm } of this.parts.gates()) {
      const told = this.toldOf(farm)
      if (told !== this.dressed.get(farm)?.told) this.dress(farm, told)
      for (const piece of this.dressed.get(farm)?.pieces ?? [])
        piece.update(deltaMs, now, view, listener, wind, false, false, reading)
    }
  }

  /** Once a frame, with every farmer's feet (world px): the gates in carnival colours greet who comes by. */
  greet(deltaMs: number, feet: readonly Vec2[]): void {
    const masks = [...this.dressed.values()].flatMap(({ pieces }) => pieces.filter(({ id }) => id === CONFETTI_PIECE))
    this.confetti.update(
      deltaMs,
      masks.map(({ image }) => image),
      feet,
    )
  }

  /** What is on show, by farm (scripted checks). */
  shown(): Record<string, string[]> {
    return Object.fromEntries([...this.dressed].map(([farm, { pieces }]) => [farm, pieces.map(({ id }) => id)]))
  }

  private dress(farm: string, told: string | undefined): void {
    for (const motion of this.dressed.get(farm)?.pieces ?? []) this.takeOff(motion)
    const worn = told === undefined ? [] : (JSON.parse(told) as Worn)
    const leaves = worn.length > 0 ? this.leavesOf(farm) : []
    const pieces = leaves.flatMap(({ position }, leaf) => {
      const piece = worn[leaf]
      const onRight = leaf > 0
      return piece ? [this.hang({ id: --this.lastId, piece, position, footprint: [], onRight })] : []
    })
    this.dressed.set(farm, { told, pieces })
  }

  /** The pieces of a farm's gate, in the order `GateDecorations` tells them. */
  private leavesOf(farm: string): MapPiece[] {
    const { map } = this.parts
    const door = gateDoorOf(farm)
    return map.pieces
      .filter(({ piece, position }) => piece === TRAIL_PIECE.gate && doorAt(map, position)?.name === door)
      .sort((one, other) => one.position.x - other.position.x)
  }

  private hang(piece: MapPiece): DecorationMotion {
    const { scene, lighting, audio, shadows, interactions, lists } = this.parts
    const image = addPieceImage(scene, piece)
    stand(image, piece, shadows)
    interactions.addPiece(piece, image)
    lists.added(image)
    return new DecorationMotion(piece, image, lighting, audio)
  }

  private takeOff(motion: DecorationMotion): void {
    const { shadows, interactions, lists } = this.parts
    motion.dispose()
    interactions.removePiece(motion.piece.id)
    shadows.replace(motion.piece.id, null)
    lists.removed(motion.image)
    motion.image.destroy()
  }

  private toldOf(farm: string): string | undefined {
    return (this.parts.room.state as { gateDecorations?: ReadonlyMap<string, string> }).gateDecorations?.get(farm)
  }
}
