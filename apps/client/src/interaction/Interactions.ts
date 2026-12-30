import { FLAT_PIECES } from '../constants/depth'
import {
  atDensity,
  doorAt,
  FOOTPRINT_HALF_SIZE_TILES,
  isBuildingFrame,
  isMovablePiece,
  isPlaceableId,
  isTiedToGate,
  PLACED_PIECE_FIRST_ID,
  doorCentre,
  isPointInPolygon,
  tileToWorld,
  vec2,
  type GameMap,
  type MapDoor,
  type MapPiece,
  type Vec2,
} from '@ff2/shared'
import type Phaser from 'phaser'
import {
  ACTION,
  ACTIONS_BY_TARGET,
  BUBBLE_ARC_RADIUS,
  BUBBLE_EXTRA_LIFT,
  DOOR_TARGET_PREFIX,
  GROUND_BUBBLE_LIFT_PX,
  GROUND_TARGET,
  KEYBOARD_REACH_TILES,
  TIED_BUBBLE_LIFT_PX,
  type ActionId,
} from '../constants/interaction'
import { pieceCoversPoint } from '../world/pieceOpacity'
import type { Interactable, OutlineTarget, OwnFarmer } from './Interactable'

const ZONE_PREFIX = 'zone:'
const PIECE_PREFIX = 'piece:'
const TILE_CENTRE_OFFSET = 0.5

// A finger can land just beyond an opaque edge. Probe two small rings in art pixels, never the whole frame.
const TAP_PADDING = atDensity(3)
const TAP_RADII = [TAP_PADDING / 2, TAP_PADDING]
const TAP_OFFSETS = TAP_RADII.flatMap((radius) =>
  Array.from({ length: 8 }, (_, i) => {
    const angle = (i * Math.PI) / 4
    return vec2(Math.round(Math.cos(angle) * radius), Math.round(Math.sin(angle) * radius))
  }),
)

/** Every bubble list starts with "walk there". */
const withWalk = (actions: readonly ActionId[] = []): readonly ActionId[] => [ACTION.walk, ...actions]

interface PieceTarget {
  piece: MapPiece
  target: string
  actions: readonly ActionId[]
  image: Phaser.GameObjects.Image
  /** The piece's foot now, in tiles (a wild piece the doc moved stands off the map's spot). */
  foot: Vec2
}

/**
 * The middle of the whole cell a ground point lies in. A tap on the ground picks that cell: it is outlined while the
 * bubbles are open and "walk" goes to its middle, so the farmer stops on the very cell that was lit (Lucas,
 * 2026-12-10: the outline and the walk target disagreed by up to half a tile).
 */
const cellCentreOf = (tile: Vec2): Vec2 =>
  vec2(Math.floor(tile.x) + TILE_CENTRE_OFFSET, Math.floor(tile.y) + TILE_CENTRE_OFFSET)

/** The whole cell a ground point lies in, for its outline. */
const cellOutline = (tile: Vec2) => ({ cell: vec2(Math.floor(tile.x), Math.floor(tile.y)) })

/** The same centred walk option and cell rim on bare ground and raised crossings. */
export function groundTarget(tile: Vec2, lift = 0): Interactable {
  const cell = cellCentreOf(tile)
  const anchor = tileToWorld(cell.x, cell.y, vec2())
  anchor.y -= GROUND_BUBBLE_LIFT_PX + lift
  const outline = cellOutline(cell)
  return {
    target: GROUND_TARGET,
    anchor,
    tile: cell,
    actions: withWalk(),
    outline: lift ? { ...outline, cellLift: lift } : outline,
  }
}

/** Things on a map that are no piece of it and move about (the horses, #888). */
export interface LooseThings {
  /** What a tap on one of these pictures offers; undefined for any other. */
  under(gameObject: Phaser.GameObjects.GameObject, tile: Vec2): Interactable | undefined
  /** The player's own that is drawn where this ground point is, whatever stands before it. */
  ownBehind(tile: Vec2): Interactable | undefined
  /** For the keyboard: the nearest within reach, and how far it is (tiles). */
  nearest(position: Vec2): { target: Interactable; tiles: number } | undefined
}

/**
 * Turns a tap into what the player can do there: a piece with actions (hit pixel-perfect on its sprite), a zone
 * with actions (hit by the tapped tile), a door to another map (walk + go), or plain ground (walk only).
 */
export class Interactions {
  private readonly byImage = new Map<Phaser.GameObjects.GameObject, PieceTarget>()
  private readonly pieces: PieceTarget[] = []
  /** Gate pieces, by the door they stand in: tapping one opens the door's bubbles. */
  private readonly doorByImage = new Map<Phaser.GameObjects.GameObject, MapDoor>()
  private readonly gatesByDoor = new Map<string, Phaser.GameObjects.Image[]>()
  /** What is tied to a gate, by piece id: it is outlined with its gate. */
  private readonly tied = new Map<number, { door: string; image: Phaser.GameObjects.Image }>()
  /** The map's horses, once it has them. */
  loose: LooseThings | undefined
  /** Where a door's bubbles open: over its gate piece when it has one. */
  private readonly doorAnchors = new Map<string, Vec2>()

  constructor(
    private readonly map: GameMap,
    pieceImages: readonly Phaser.GameObjects.Image[],
    /**
     * What a door offers: going through it, for a visitor on a friend's farm going back out (#168), or per door (the
     * trail's gates: visit a friend, befriend any other neighbour, #337).
     */
    private readonly doorAction: ActionId | ((door: MapDoor) => ActionId) = ACTION.travel,
    /** How much higher a gate's bubbles open than its top (world px): the trail's open clear of the fence. */
    private readonly gateBubbleLiftPx = 0,
    allowMoves = false,
  ) {
    map.pieces.forEach((piece, index) => {
      const door = doorAt(map, piece.position)
      const gate = pieceImages[index]
      if (!piece.scenery && door && gate && piece.id < PLACED_PIECE_FIRST_ID) {
        this.addGate(door, gate)
        return
      }
      const image = pieceImages[index]
      if (image) this.addPiece(piece, image, undefined, allowMoves && isMovablePiece(piece))
    })
  }

  /**
   * A piece with actions takes taps (a wild thing that grew by itself joins here when it appears, #147). `target` names
   * its actions when they belong to that one piece rather than to its kind (the garden sign, #139).
   */
  addPiece(
    piece: MapPiece,
    image: Phaser.GameObjects.Image,
    target = `${PIECE_PREFIX}${piece.piece}`,
    movable = false,
  ): void {
    if (piece.scenery) return // Decorative scenery (biome trees or reused functional props) never takes actions (#650).
    const gate = isTiedToGate(piece.piece) ? doorAt(this.map, piece.position) : undefined
    if (gate) this.tied.set(piece.id, { door: gate.name, image })
    const own = ACTIONS_BY_TARGET[target] ?? (isBuildingFrame(piece.piece) ? [] : undefined)
    const store = piece.id >= PLACED_PIECE_FIRST_ID && isPlaceableId(piece.piece)
    const actions = movable ? [...(own ?? []), ACTION.move, ...(store ? [ACTION.storeDecoration] : [])] : own
    if (!actions) return
    // Small flat pieces (twigs) take a tap anywhere on their frame: pixel-perfect, a finger misses the thin sticks.
    image.setInteractive(FLAT_PIECES.has(piece.piece) ? undefined : { pixelPerfect: true })
    // A repair piece joins again under its own target: one entry a piece, so its foot follows a move.
    this.dropTarget(piece.id)
    const pieceTarget = {
      piece,
      target,
      actions: withWalk(actions),
      image,
      foot: vec2(piece.position.x, piece.position.y),
    }
    this.byImage.set(image, pieceTarget)
    this.pieces.push(pieceTarget)
  }

  /** The pieces that stand in a door (its gate), none when it has no gate. */
  gatesOf(doorName: string): readonly Phaser.GameObjects.Image[] {
    return this.gatesByDoor.get(doorName) ?? []
  }

  /** What a tap on this one piece offers, wherever the finger was (the number over it); undefined when it is gone. */
  onPiece(pieceId: number): Interactable | undefined {
    const target = this.find(pieceId)
    return target && this.pieceTarget(target, vec2(target.foot.x, target.foot.y))
  }

  /** A piece's picture as it stands now; undefined when it is gone. */
  imageOf(pieceId: number): Phaser.GameObjects.Image | undefined {
    return this.find(pieceId)?.image
  }

  /** The pictures of all pieces that take taps. */
  get images(): Phaser.GameObjects.Image[] {
    return this.pieces.map(({ image }) => image)
  }

  /** A piece that is gone (a grown rock broken) takes no more taps. */
  removePiece(pieceId: number): void {
    this.tied.delete(pieceId)
    this.dropTarget(pieceId)
  }

  private dropTarget(pieceId: number): void {
    const index = this.pieces.findIndex((candidate) => candidate.piece.id === pieceId)
    if (index < 0) return
    this.byImage.delete(this.pieces[index]!.image)
    this.pieces.splice(index, 1)
  }

  /** The player's own farmer where a world point is on them. */
  ownFarmer: ((x: number, y: number) => OwnFarmer | undefined) | undefined

  /**
   * What a tap at a ground point (tiles), over these interactive objects, offers, the player's own farmer under the
   * finger included; undefined on blocked ground.
   */
  at(tile: Vec2, over: readonly Phaser.GameObjects.GameObject[]): Interactable | undefined {
    const { x, y } = tileToWorld(tile.x, tile.y, vec2())
    const farmer = this.ownFarmer?.(x, y)
    const thing = this.thingAt(tile, over)
    if (!farmer) return thing
    return { ...(thing ?? groundTarget(tile)), farmer }
  }

  private thingAt(tile: Vec2, over: readonly Phaser.GameObjects.GameObject[]): Interactable | undefined {
    const tapped = vec2(tile.x, tile.y)
    for (const gameObject of over) {
      const loose = this.loose?.under(gameObject, tapped)
      if (loose) return loose
      const gate = this.doorByImage.get(gameObject)
      if (gate) return this.gateTarget(gate)
      const piece = this.byImage.get(gameObject)
      if (piece) return (this.onlyWalks(piece) && this.loose?.ownBehind(tapped)) || this.pieceTarget(piece, tapped)
    }
    const own = this.loose?.ownBehind(tapped)
    if (own) return own
    const door = doorAt(this.map, tapped)
    if (door) return this.doorTarget(door, cellCentreOf(tapped))
    const near = this.nearSprite(tapped)
    if (near) return near
    const zone = this.zoneAt(tapped)
    if (zone) return zone
    const cell = cellCentreOf(tapped)
    if (
      this.map.collision.isBlockedAt(tapped.x, tapped.y) ||
      this.map.collision.isSquareBlocked(cell.x, cell.y, FOOTPRINT_HALF_SIZE_TILES)
    )
      return undefined
    return groundTarget(cell)
  }

  /** A building with nothing to do at it: the roof a rider is seen through must not keep the taps meant for them. */
  private onlyWalks({ actions }: PieceTarget): boolean {
    return actions.every((action) => action === ACTION.walk)
  }

  /** Phaser already tried direct hits in draw order. Only expand a miss, before falling through to a plot or ground. */
  private nearSprite(tile: Vec2): Interactable | undefined {
    const { x, y } = tileToWorld(tile.x, tile.y, vec2())
    let best: Phaser.GameObjects.Image | undefined
    let distance = Infinity
    const consider = (image: Phaser.GameObjects.Image, rockCell = false) => {
      if (!image.visible || !image.input?.enabled || image.alpha === 0) return
      // Even a small mineable rock blocks its tile. Its empty corners still offer the pickaxe.
      const d = rockCell ? 0 : nearbyPixel(image, x, y)
      if (d < distance || (best && d === distance && image.depth >= best.depth)) {
        distance = d
        best = image
      }
    }
    for (const { image, actions, foot } of this.byImage.values()) {
      const rockCell =
        actions.includes(ACTION.mine) &&
        Math.floor(foot.x) === Math.floor(tile.x) &&
        Math.floor(foot.y) === Math.floor(tile.y)
      consider(image, rockCell)
    }
    for (const gates of this.gatesByDoor.values()) for (const gate of gates) consider(gate)
    if (!best) return undefined
    const door = this.doorByImage.get(best)
    return door ? this.gateTarget(door) : this.pieceTarget(this.byImage.get(best)!, tile)
  }

  /** For the keyboard: a door within reach, the zone the player stands in, else the nearest piece with actions. */
  nearest(position: Vec2): Interactable | undefined {
    const door = this.doorNear(position)
    if (door) return this.doorTarget(door, vec2(position.x, position.y))
    const zone = this.zoneAt(vec2(position.x, position.y))
    if (zone) return zone
    const loose = this.loose?.nearest(position)
    let best: PieceTarget | undefined
    let bestDistance = loose?.tiles ?? KEYBOARD_REACH_TILES
    for (const pieceTarget of this.pieces) {
      // A piece cleared away (cut weeds) is not there to act on.
      if (!pieceTarget.image.visible) continue
      const { x, y } = pieceTarget.foot
      const distance = Math.hypot(x - position.x, y - position.y)
      if (distance <= bestDistance) {
        best = pieceTarget
        bestDistance = distance
      }
    }
    return best ? this.pieceTarget(best, vec2(position.x, position.y)) : loose?.target
  }

  /** A piece stands at a new foot (tiles): the keyboard reaches it there. */
  moveFoot(pieceId: number, foot: Vec2): void {
    const target = this.find(pieceId)
    if (target) target.foot = vec2(foot.x, foot.y)
  }

  private find(pieceId: number): PieceTarget | undefined {
    return this.pieces.find((candidate) => candidate.piece.id === pieceId)
  }

  /** Whether a cell (whole tiles) lies in a zone of this kind (its centre is inside the zone's area). */
  cellInZone(u: number, v: number, kind: string): boolean {
    const centreU = u + TILE_CENTRE_OFFSET
    const centreV = v + TILE_CENTRE_OFFSET
    return this.map.zones.some((zone) => zone.kind === kind && isPointInPolygon(centreU, centreV, zone.area))
  }

  /** Bubbles open over the piece's top as it stands now (a felled tree's stump is far lower than the tree). */
  private pieceTarget(piece: PieceTarget, tile: Vec2): Interactable {
    const gate = isTiedToGate(piece.piece.piece) ? doorAt(this.map, piece.foot) : undefined
    if (gate) return this.tiedTarget(piece, this.gateTarget(gate))
    const top = piece.image.getTopCenter()
    return {
      target: piece.target,
      anchor: vec2(top.x, top.y + BUBBLE_ARC_RADIUS - (BUBBLE_EXTRA_LIFT[piece.target] ?? 0)),
      tile,
      actions: piece.actions,
      outline: { images: [piece.image] },
      pieceId: piece.piece.id,
    }
  }

  /** What hangs over the gate still leads out through it, and offers its own actions after that. */
  private tiedTarget({ piece, actions }: PieceTarget, gate: Interactable): Interactable {
    const own = actions.filter((action) => action !== ACTION.walk)
    const anchor = vec2(gate.anchor.x, gate.anchor.y - TIED_BUBBLE_LIFT_PX)
    return { ...gate, anchor, actions: [...gate.actions, ...own], pieceId: piece.id }
  }

  /** A piece standing in a door (the gate): tappable, and the door's bubbles open over its middle top. */
  /**
   * A piece that stands for a door: tapping it opens the door's bubbles. Pieces inside a door's area join on their own;
   * a piece beside its door joins here (the mine's mouth over its door cell, #184).
   */
  addGate(door: MapDoor, gate: Phaser.GameObjects.Image): void {
    gate.setInteractive({ pixelPerfect: true })
    this.doorByImage.set(gate, door)
    this.gatesByDoor.set(door.name, [...(this.gatesByDoor.get(door.name) ?? []), gate])
    const centre = tileToWorld(doorCentre(door).x, doorCentre(door).y, vec2())
    const top = gate.getTopCenter().y + BUBBLE_ARC_RADIUS - this.gateBubbleLiftPx
    const known = this.doorAnchors.get(door.name)
    this.doorAnchors.set(door.name, vec2(centre.x, known ? Math.min(known.y, top) : top))
  }

  /** The door whose middle is within keyboard reach of a ground point. */
  private doorNear(position: Vec2): MapDoor | undefined {
    const centre = vec2()
    return this.map.doors.find((door) => {
      doorCentre(door, centre)
      return Math.hypot(centre.x - position.x, centre.y - position.y) <= KEYBOARD_REACH_TILES
    })
  }

  /** A door tapped on its gate, or on the plaque that names it: "walk" goes to its middle. */
  gateTarget(door: MapDoor): Interactable {
    return this.doorTarget(door, doorCentre(door))
  }

  /** A door: walk to the tapped point, or go through it (the bubbles open over its middle). */
  private doorTarget(door: MapDoor, tile: Vec2): Interactable {
    const gateAnchor = this.doorAnchors.get(door.name)
    const centre = doorCentre(door)
    const anchor = gateAnchor ? vec2(gateAnchor.x, gateAnchor.y) : tileToWorld(centre.x, centre.y, vec2())
    if (!gateAnchor) anchor.y -= GROUND_BUBBLE_LIFT_PX
    const gates = this.gatesByDoor.get(door.name)
    return {
      target: `${DOOR_TARGET_PREFIX}${door.name}`,
      anchor,
      tile,
      actions: withWalk([typeof this.doorAction === 'function' ? this.doorAction(door) : this.doorAction]),
      outline: gates ? this.gateOutline(door.name, gates) : cellOutline(tile),
    }
  }

  /** One rim around the whole gate and what is tied to it: it lies under them all, so none of it shows between them. */
  private gateOutline(door: string, gates: readonly Phaser.GameObjects.Image[]): OutlineTarget {
    const tied = [...this.tied.values()].filter((each) => each.door === door).map(({ image }) => image)
    const images = [...gates, ...tied]
    return { images, baseDepth: Math.min(...images.map(({ depth }) => depth)) }
  }

  /** The zone with actions at a ground point; bubbles open over the centre of that tile. */
  private zoneAt(tile: Vec2): Interactable | undefined {
    for (const zone of this.map.zones) {
      const target = `${ZONE_PREFIX}${zone.kind}`
      const actions = ACTIONS_BY_TARGET[target]
      if (!actions || !isPointInPolygon(tile.x, tile.y, zone.area)) continue
      const cell = cellCentreOf(tile)
      const anchor = tileToWorld(cell.x, cell.y, vec2())
      anchor.y -= GROUND_BUBBLE_LIFT_PX
      const point = actions.includes(ACTION.fish) ? vec2(tile.x, tile.y) : cell
      return { target, anchor, tile: point, actions: withWalk(actions), outline: cellOutline(cell) }
    }
    return undefined
  }
}

/** Static world pieces are drawn at native scale. Reject distant frames before sampling the current atlas frame. */
export function nearbyPixel(image: Phaser.GameObjects.Image, x: number, y: number): number {
  const u = x - image.x + image.displayOriginX
  const v = y - image.y + image.displayOriginY
  if (u < -TAP_PADDING || v < -TAP_PADDING || u >= image.width + TAP_PADDING || v >= image.height + TAP_PADDING)
    return Infinity
  for (const { x: dx, y: dy } of TAP_OFFSETS) {
    if (pieceCoversPoint(image, x + dx, y + dy)) return dx ** 2 + dy ** 2
  }
  return Infinity
}
