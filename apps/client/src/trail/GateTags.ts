import {
  TRAIL_PIECE,
  doorCentre,
  farmOfGateDoor,
  tileToWorld,
  vec2,
  type GameMap,
  type MapPiece,
  type TrailGate,
  type Vec2,
} from '@ff2/shared'
import type Phaser from 'phaser'
import { PIECES_ATLAS_KEY } from '../constants/assets'
import { FARMER_HEAD_ABOVE_FOOT } from '../constants/character'
import { DEPTH } from '../constants/depth'
import { GATE_TAG } from '../constants/trail'
import { FARMER_PIN } from '../constants/ui'
import { GateTag, type TagBox } from './GateTag'

interface PlacedTag {
  tag: GateTag
  /** The gate's middle on the ground (tiles). */
  at: Vec2
  farm: string
}

/** A gate's mailbox stands this close to its door's middle (tiles; shared `addGate` puts it ~2.3 away). */
const MAILBOX_NEAR_TILES = 4

/**
 * The living name tags over every neighbour's gate on the trail (#337): each springs up as the farmer walks up to its
 * gate and folds as they walk on, so a long trail never reads as a wall of labels; the nearest stands a little higher.
 * A tag points down at its gate's mailbox (critic r1), stays whole on screen and stacks clear of its neighbours.
 */
export class GateTags {
  private readonly tags: PlacedTag[] = []
  private readonly boxes: TagBox[] = []
  private nearest: PlacedTag | undefined

  constructor(
    private readonly scene: Phaser.Scene,
    map: GameMap,
    gates: readonly TrailGate[],
  ) {
    const mailboxes = map.pieces.filter((piece) => piece.piece === TRAIL_PIECE.mailbox)
    for (const door of map.doors) {
      const farm = farmOfGateDoor(door.name)
      const gate = farm === null ? undefined : gates.find((candidate) => candidate.farm === farm)
      if (!gate) continue
      const at = doorCentre(door)
      const anchor = this.anchorOf(at, mailboxes)
      const tag = new GateTag(scene, gate, anchor.x, anchor.y, DEPTH.names)
      this.tags.push({ tag, at, farm: gate.farm })
    }
    // Nearest the camera first (lowest on screen): those behind stack above them.
    this.tags.sort((a, b) => b.tag.anchor.y - a.tag.anchor.y)
  }

  /** Reuse the original anchor. The new plaque springs up on the next frame if still in reach. */
  replace(gate: TrailGate, closed: boolean): void {
    const placed = this.tags.find((entry) => entry.farm === gate.farm)
    if (!placed) return
    const { x, y } = placed.tag.anchor
    placed.tag.destroy()
    placed.tag = new GateTag(this.scene, gate, x, y, DEPTH.names, closed)
  }

  /** The farms whose tags are up (scripted checks). */
  get shownFarms(): string[] {
    return this.tags.filter(({ tag }) => tag.isShown).map(({ farm }) => farm)
  }

  /**
   * Once a frame, after the camera moved. `keepClear` is a screen point (game px) with a radius the tags must not
   * cover, such as the home pin riding the screen's edge.
   */
  update(
    farmer: Vec2,
    bubblesOpen: boolean,
    timeMs: number,
    approach: () => void,
    keepClear?: { x: number; y: number; radius: number },
  ): void {
    const nearest = this.nearestTo(farmer)
    const camera = this.scene.cameras.main
    const onlyNearest = camera.zoom < GATE_TAG.oneAtATimeBelowZoom
    this.boxes.length = 0
    this.boxes.push(this.farmerBox(farmer))
    if (keepClear) {
      const at = camera.getWorldPoint(keepClear.x, keepClear.y)
      const r = keepClear.radius / camera.zoom
      this.boxes.push({ left: at.x - r, right: at.x + r, top: at.y - r, bottom: at.y + r })
    }
    for (const placed of this.tags) {
      const isNearest = placed === nearest
      const allowed = !bubblesOpen && (isNearest || !onlyNearest)
      const wasShown = placed.tag.isShown
      placed.tag.update(this.distance(placed, farmer), isNearest, allowed, timeMs)
      if (!wasShown && placed.tag.isShown) approach()
      const box = placed.tag.place(camera, GATE_TAG.screenMarginPx, this.boxes)
      if (box) this.boxes.push(box)
    }
  }

  /** The gate nearest the farmer; the one that was keeps it until another is clearly closer. */
  private nearestTo(farmer: Vec2): PlacedTag | undefined {
    let nearestDistance = this.nearest ? this.distance(this.nearest, farmer) - GATE_TAG.nearestStickTiles : Infinity
    for (const placed of this.tags) {
      const distance = this.distance(placed, farmer)
      if (distance >= nearestDistance) continue
      nearestDistance = distance
      this.nearest = placed
    }
    return this.nearest
  }

  /** The tail's tip over the top of the gate's mailbox, else over the gate's middle. */
  private anchorOf(at: Vec2, mailboxes: readonly MapPiece[]): Vec2 {
    const mailbox = mailboxes.find(
      (piece) => Math.hypot(piece.position.x - at.x, piece.position.y - at.y) <= MAILBOX_NEAR_TILES,
    )
    if (!mailbox) {
      const foot = tileToWorld(at.x, at.y, vec2())
      return vec2(foot.x, foot.y - GATE_TAG.liftPx)
    }
    const foot = tileToWorld(mailbox.position.x, mailbox.position.y, vec2())
    const frame = this.scene.textures.getFrame(PIECES_ATLAS_KEY, mailbox.piece)
    const above = frame ? frame.pivotY * frame.realHeight : 0
    return vec2(foot.x, foot.y - above - GATE_TAG.overMailboxPx)
  }

  /** The farmer's body: a plaque held at the screen's edge for a gate still out of view must not hide them. */
  private farmerBox(farmer: Vec2): TagBox {
    const foot = tileToWorld(farmer.x, farmer.y, vec2())
    const half = FARMER_PIN.bodyHalfWidth
    return { left: foot.x - half, right: foot.x + half, top: foot.y - FARMER_HEAD_ABOVE_FOOT, bottom: foot.y }
  }

  private distance(placed: PlacedTag, farmer: Vec2): number {
    return Math.hypot(placed.at.x - farmer.x, placed.at.y - farmer.y)
  }
}
