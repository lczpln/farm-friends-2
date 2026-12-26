import {
  doorAt,
  doorCentre,
  gateDoorOf,
  tileToWorld,
  vec2,
  TRAIL_PIECE,
  type GameMap,
  type Ground,
  type MapDoor,
  type MapPiece,
  type TrailGate,
  type Vec2,
} from '@ff2/shared'
import type Phaser from 'phaser'
import { PIECES_ATLAS_KEY } from '../constants/assets'
import { SOUND } from '../constants/audio'
import { GATE_RAISING } from '../constants/trail'
import { prefersReducedMotion } from '../ui/kit/feel'
import type { GroundLayer } from '../world/GroundLayer'
import type { GroundShadows } from '../world/GroundShadows'
import { addPieceImage, shadowStampOf } from '../world/PieceLayer'
import { raisePose } from './raisePose'

/** The trail on screen, which a raised gate changes in place. */
export interface ShownTrail {
  map: GameMap
  ground: Ground
  groundLayer: GroundLayer
  /** One image per piece of the map, in its order. */
  images: Phaser.GameObjects.Image[]
  shadows: GroundShadows
}

/** What the scene does around the show: effects on ground points (tiles), sounds and everything that lists pieces. */
export interface RaisingHooks {
  dust: (at: Vec2, scale: number) => void
  puff: (at: Vec2) => void
  sparkle: (at: Vec2, scale: number) => void
  play: (sound: string) => void
  /** A piece stands for good; `door` when it is one of the gate's leaves. */
  added: (piece: MapPiece, image: Phaser.GameObjects.Image, door: MapDoor | undefined) => void
  removed: (image: Phaser.GameObjects.Image) => void
  /** The gate is up: its name may show. */
  named: (gate: TrailGate) => void
}

interface Raised {
  piece: MapPiece
  image: Phaser.GameObjects.Image
}

const placeOf = ({ piece, position }: MapPiece): string => `${piece}:${position.x.toFixed(3)}:${position.y.toFixed(3)}`

/**
 * Raises a new farm's gate on the open trail (GATE_RAISING). The trail rebuilt with that farm differs from the one on
 * screen only at its lot: the fence boards that go, the pieces that come and the dirt of its path. The ground opens
 * (doors, collision) at once, as on the server; the show only catches up with it.
 */
export class GateRaising {
  /** Farms made close together go up one after the other. */
  private readonly waiting: TrailGate[] = []
  private busy = false
  private readonly images = new Map<string, Phaser.GameObjects.Image>()
  /** Ids for the new pieces: the rebuilt map numbers its pieces afresh, and theirs may be taken here. */
  private nextId: number

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly shown: ShownTrail,
    private readonly hooks: RaisingHooks,
    /** Takes the gate among the trail's and builds the trail with it. */
    private readonly trailWith: (gate: TrailGate) => { map: GameMap; ground: Ground },
  ) {
    shown.map.pieces.forEach((piece, index) => this.images.set(placeOf(piece), shown.images[index]!))
    this.nextId = shown.map.pieces.reduce((most, { id }) => Math.max(most, id), 0) + 1
  }

  raise(gate: TrailGate): void {
    this.waiting.push(gate)
    if (!this.busy) this.raiseNext()
  }

  private raiseNext(): void {
    const gate = this.waiting.shift()
    this.busy = gate !== undefined
    if (gate) this.show(gate, this.trailWith(gate))
  }

  private show(gate: TrailGate, next: { map: GameMap; ground: Ground }): void {
    const { map } = this.shown
    const stays = new Set(next.map.pieces.map(placeOf))
    const boards = map.pieces.filter((piece) => !stays.has(placeOf(piece)))
    const fresh = next.map.pieces
      .filter((piece) => !this.images.has(placeOf(piece)))
      .map((piece) => ({ ...piece, id: this.nextId++ }))
    const door = next.map.doors.find(({ name }) => name === gateDoorOf(gate.farm))
    if (!door) return this.raiseNext()
    map.doors.push(door)
    map.spawns = next.map.spawns
    map.collision.copyFrom(next.map.collision)
    map.pieces = [...map.pieces.filter((piece) => stays.has(placeOf(piece))), ...fresh]

    const leaves = fresh.filter(({ piece }) => piece === TRAIL_PIECE.gate)
    const rest = fresh.filter(({ piece }) => piece !== TRAIL_PIECE.gate)
    const middle = doorCentre(door)
    this.knock(boards, middle)
    this.takeOff(boards)
    this.layPath(next.ground, middle)
    const { gate: gateFeel, mailbox, doneAtMs, plaqueAtMs, sparkleScale } = GATE_RAISING
    this.after(gateFeel.soundAtMs, () => this.play(SOUND.gate, middle))
    leaves.forEach((piece, i) =>
      this.springUp(piece, gateFeel.atMs + i * gateFeel.everyMs, gateFeel.ms, gateFeel.hopPx, () => {
        this.hooks.dust(piece.position, gateFeel.dustScale)
      }),
    )
    for (const piece of rest) {
      this.springUp(piece, mailbox.atMs, mailbox.ms, mailbox.hopPx, () => this.hooks.puff(piece.position))
    }
    this.after(doneAtMs, () => {
      this.play(SOUND.buildDone, middle)
      this.hooks.sparkle(middle, sparkleScale)
    })
    this.after(plaqueAtMs, () => {
      this.hooks.named(gate)
      this.raiseNext()
    })
  }

  /** Heard only by who sees it: the trail is long, and a gate may go up at its other end. */
  private play(sound: string, at: Vec2): void {
    const { x, y } = tileToWorld(at.x, at.y, vec2())
    if (this.scene.cameras.main.worldView.contains(x, y)) this.hooks.play(sound)
  }

  /** The hammer behind the fence: each blow shakes the boards by a pixel and shakes dust off them. */
  private knock(boards: readonly MapPiece[], middle: Vec2): void {
    const { count, everyMs, shakePx, lastBlow, dustScale, dustInFrontTiles } = GATE_RAISING.knocks
    const images = boards.map((board) => this.images.get(placeOf(board))!)
    for (let blow = 0; blow < count; blow++) {
      this.after(blow * everyMs, () => {
        this.play(SOUND.fenceKnock, middle)
        const side = blow % 2 === 0 ? 1 : -1
        const force = blow === count - 1 ? lastBlow : 1
        this.hooks.dust(vec2(middle.x + side / 2, middle.y + dustInFrontTiles), dustScale)
        if (prefersReducedMotion()) return
        for (const image of images) {
          const { x } = image
          this.scene.tweens.addCounter({
            from: 1,
            to: 0,
            duration: everyMs,
            onUpdate: (tween) => {
              const left = tween.getValue() ?? 0
              image.x = x + Math.round(Math.sin(left * Math.PI * 4) * left * 1.5) * shakePx * force
            },
            onComplete: () => (image.x = x),
          })
        }
      })
    }
  }

  private takeOff(boards: readonly MapPiece[]): void {
    const { atMs, everyMs, ms, risePx, ease } = GATE_RAISING.fenceOff
    boards.forEach((board, i) => {
      const image = this.images.get(placeOf(board))!
      this.images.delete(placeOf(board))
      this.after(atMs + i * everyMs, () => {
        this.shown.shadows.replace(board.id, null)
        this.hooks.puff(board.position)
        this.scene.tweens.add({
          targets: image,
          y: image.y - risePx,
          scale: 0,
          duration: ms,
          ease,
          onComplete: () => {
            this.hooks.removed(image)
            image.destroy()
          },
        })
      })
    })
  }

  /** The dirt runs up from the lane to the gate, each row under its own puffs. */
  private layPath(next: Ground, middle: Vec2): void {
    const { ground, groundLayer } = this.shown
    const rows = new Map<number, { u: number; v: number }[]>()
    for (const cell of ground.cellsChangedFrom(next)) {
      const terrain = next.terrainOf(cell.u, cell.v)
      if (!terrain || terrain === ground.terrainOf(cell.u, cell.v)) continue
      rows.set(cell.v, [...(rows.get(cell.v) ?? []), cell])
    }
    const { atMs, everyMs } = GATE_RAISING.path
    const nearLaneFirst = [...rows.keys()].sort((a, b) => b - a)
    nearLaneFirst.forEach((v, i) => {
      this.after(atMs + i * everyMs, () => {
        for (const cell of rows.get(v)!) {
          ground.setCell(cell.u, cell.v, next.terrainOf(cell.u, cell.v)!)
          groundLayer.refresh(cell.u, cell.v)
        }
        this.play(SOUND.stepEarth, middle)
        this.hooks.puff(vec2(middle.x - 0.5, v + 0.5))
        this.hooks.puff(vec2(middle.x + 0.5, v + 0.5))
      })
    })
  }

  /** A piece springs up from its foot, leaves the ground for a moment and settles with a squash. */
  private springUp(piece: MapPiece, atMs: number, ms: number, hopPx: number, landed: () => void): void {
    this.after(atMs, () => {
      const image = addPieceImage(this.scene, piece)
      this.images.set(placeOf(piece), image)
      let down = false
      this.scene.tweens.addCounter({
        from: 0,
        to: 1,
        duration: ms,
        onUpdate: (tween) => {
          const share = tween.getValue() ?? 1
          const pose = raisePose(share)
          if (!down && share >= GATE_RAISING.stretch.landAt) {
            down = true
            landed()
          }
          image.setScale(pose.scaleX, pose.scaleY)
          image.y = this.footOf(piece).y - (prefersReducedMotion() ? 0 : pose.lift * hopPx)
        },
        onComplete: () => this.stand({ piece, image }),
      })
    })
  }

  private stand({ piece, image }: Raised): void {
    const foot = this.footOf(piece)
    image.setScale(1).setPosition(foot.x, foot.y)
    const atlas = this.scene.textures.get(PIECES_ATLAS_KEY)
    this.shown.shadows.replace(piece.id, shadowStampOf(atlas, piece.piece, piece, foot.x, foot.y))
    this.hooks.added(piece, image, piece.scenery ? undefined : doorAt(this.shown.map, piece.position))
  }

  private footOf(piece: MapPiece): Vec2 {
    return tileToWorld(piece.position.x, piece.position.y, vec2())
  }

  private after(ms: number, then: () => void): void {
    if (ms <= 0) then()
    else this.scene.time.delayedCall(ms, then)
  }
}
