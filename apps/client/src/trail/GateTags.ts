import {
  TRAIL_GATE_KIND,
  TRAIL_PIECE,
  doorCentre,
  farmOfGateDoor,
  tileToWorld,
  vec2,
  worldToTile,
  type GameMap,
  type MapDoor,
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
import type { NameNeighbour, NameSurroundings } from '../names/PlayerNames'
import { insetInView, nearestFirst } from './gateSight'
import { GateTag } from './GateTag'
import type { TagBox } from './tagPlace'
import type { GateBadge } from './TrailGateWatch'

interface PlacedTag {
  tag: GateTag
  /** The gate's middle on the ground (tiles). */
  at: Vec2
  farm: string
  door: MapDoor
}

/** A plaque on show: where it hangs (world px) and the gate it names. */
interface ShownPlaque extends TagBox {
  door: MapDoor
}

/** A gate's mailbox stands this close to its door's middle (tiles; shared `addGate` puts it ~2.3 away). */
const MAILBOX_NEAR_TILES = 4

/**
 * The living name tags over every neighbour's gate on the trail (#337): each springs up as the farmer walks up to its
 * gate or the camera is dragged to it (Lucas 2026-12-23), and folds as they move on, so a long trail never reads as a wall
 * of labels; the one nearest the middle of the view stands a little higher.
 * That one takes its place first: a neighbour's never pushes it out of the screen.
 * A tag points down at its gate's mailbox (critic r1), stays whole on screen and stacks clear of its neighbours.
 */
export class GateTags implements NameNeighbour {
  private readonly tags: PlacedTag[] = []
  private readonly boxes: TagBox[] = []
  private readonly plaques: ShownPlaque[] = []
  private nearest: PlacedTag | undefined
  /** The ground in the middle of the view (tiles). */
  private readonly look = vec2()

  constructor(
    private readonly scene: Phaser.Scene,
    map: GameMap,
    gates: readonly TrailGate[],
    private readonly badgeOf: (gate: TrailGate) => GateBadge,
  ) {
    this.add(map, gates)
  }

  /** Hangs a plaque over the door of each of these gates (the player's own has its FAZENDA sign instead). */
  add(map: GameMap, gates: readonly TrailGate[]): void {
    const mailboxes = map.pieces.filter((piece) => piece.piece === TRAIL_PIECE.mailbox)
    for (const door of map.doors) {
      const farm = farmOfGateDoor(door.name)
      const gate = farm === null ? undefined : gates.find((candidate) => candidate.farm === farm)
      if (!gate || gate.kind === TRAIL_GATE_KIND.own) continue
      const at = doorCentre(door)
      const anchor = this.anchorOf(at, mailboxes)
      const tag = new GateTag(this.scene, gate, anchor.x, anchor.y, DEPTH.names, this.badgeOf(gate))
      this.tags.push({ tag, at, farm: gate.farm, door })
    }
    // Nearest the camera first (lowest on screen): those behind stack above them.
    this.tags.sort((a, b) => b.tag.anchor.y - a.tag.anchor.y)
  }

  /** Reuse the original anchor. The new plaque springs up on the next frame if still in reach. */
  replace(gate: TrailGate): void {
    const placed = this.tags.find((entry) => entry.farm === gate.farm)
    if (!placed) return
    const { x, y } = placed.tag.anchor
    placed.tag.destroy()
    placed.tag = new GateTag(this.scene, gate, x, y, DEPTH.names, this.badgeOf(gate))
  }

  /** The farms whose tags are up (scripted checks). */
  get shownFarms(): string[] {
    return this.tags.filter(({ tag }) => tag.isShown).map(({ farm }) => farm)
  }

  /**
   * Once a frame, after the camera moved. `keepClear` are the middles (game px) of the pins riding the screen's edge,
   * which the tags must not cover; `stalls` are where the gates' stalls stand (world px), nor these. `hudBottom` is where the HUD ends (screen px).
   */
  update(
    farmer: Vec2,
    bubblesOpen: boolean,
    timeMs: number,
    approach: () => void,
    keepClear: readonly { x: number; y: number }[],
    stalls: readonly TagBox[],
    hudBottom: number,
  ): void {
    const camera = this.scene.cameras.main
    const view = camera.worldView
    worldToTile(view.centerX, view.centerY, this.look)
    const nearest = this.nearestTo(this.look)
    const farmerFoot = tileToWorld(farmer.x, farmer.y, vec2())
    const farmerInView = view.contains(farmerFoot.x, farmerFoot.y)
    const onlyNearest = camera.zoom < GATE_TAG.oneAtATimeBelowZoom
    this.boxes.length = 0
    this.plaques.length = 0
    this.boxes.push(this.farmerBox(farmer), ...stalls)
    for (const pin of keepClear) {
      const at = camera.getWorldPoint(pin.x, pin.y)
      const r = FARMER_PIN.hitRadius / camera.zoom
      this.boxes.push({ left: at.x - r, right: at.x + r, top: at.y - r, bottom: at.y + r })
    }
    for (const placed of nearestFirst(this.tags, nearest)) {
      const isNearest = placed === nearest
      const allowed = !bubblesOpen && (isNearest || !onlyNearest)
      const wasShown = placed.tag.isShown
      const sight = {
        // A farmer left out of view raises nothing: their gates' plaques would only ride the screen's edge.
        farmerTiles: farmerInView ? this.distance(placed, farmer) : Infinity,
        lookTiles: this.distance(placed, this.look),
        insetPx: insetInView(placed.tag.anchor, view, camera.zoom),
      }
      placed.tag.update(sight, isNearest, allowed, timeMs)
      if (!wasShown && placed.tag.isShown) approach()
      const box = placed.tag.place(camera, GATE_TAG.screenMarginPx, hudBottom + GATE_TAG.screenMarginPx, this.boxes)
      if (!box) continue
      this.boxes.push(box)
      this.plaques.push({ ...box, door: placed.door })
    }
  }

  /** The gate whose plaque hangs over a world point: players tap the name as much as the gate (Lucas 2026-12-25). */
  doorAt(x: number, y: number): MapDoor | undefined {
    return this.plaques.find((box) => x >= box.left && x <= box.right && y >= box.top && y <= box.bottom)?.door
  }

  /** The middle of each plaque on show in world px, by its door's name (scripted checks). */
  get shownPlaques(): { name: string; x: number; y: number }[] {
    return this.plaques.map(({ door, left, right, top, bottom }) => ({
      name: door.name,
      x: (left + right) / 2,
      y: (top + bottom) / 2,
    }))
  }

  /** The players' names keep off the plaques. */
  appendToNames(around: NameSurroundings): void {
    around.boxes.push(...this.plaques)
  }

  /** The gate nearest a point on the ground; the one that was keeps it until another is clearly closer. */
  private nearestTo(point: Vec2): PlacedTag | undefined {
    let nearestDistance = this.nearest ? this.distance(this.nearest, point) - GATE_TAG.nearestStickTiles : Infinity
    for (const placed of this.tags) {
      const distance = this.distance(placed, point)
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

  private distance(placed: PlacedTag, point: Vec2): number {
    return Math.hypot(placed.at.x - point.x, placed.at.y - point.y)
  }
}
