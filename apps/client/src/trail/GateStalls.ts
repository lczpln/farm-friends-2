import {
  stallEarnings,
  stallSpotOf,
  tileToWorld,
  TRAIL_GATE_KIND,
  TRAIL_PIECE,
  vec2,
  worldToTile,
  type GameMap,
  type Vec2,
  type MapPiece,
  type StallGoods,
  type TrailGate,
} from '@ff2/shared'
import Phaser from 'phaser'
import { SOUND } from '../constants/audio'
import { GATE_STALL } from '../constants/gateStall'
import type { NameNeighbour, NameSurroundings } from '../names/PlayerNames'
import { SignBalloon } from '../world/SignBalloon'
import { gateHead } from './gateHead'
import type { TagBox } from './tagPlace'
import { StallDesk, type StallDeskParts } from './StallDesk'
import { StallFigure, type StallLists } from './StallFigure'

/** A gate's stall on this trail. */
interface Stall {
  gate: TrailGate
  piece: MapPiece
  figure: StallFigure
  /** What the room last said is for sale there, as it came. */
  told: string | undefined
  goods: readonly StallGoods[]
  headKey?: string
}

export interface GateStallsParts extends StallDeskParts {
  map: GameMap
  lists: StallLists
  /** Lights a lamp at night; the returned call puts it out. */
  light: (lamp: Phaser.GameObjects.Image) => () => void
}

/**
 * Every farm's stall on the trail (#756): what each shows, the coin over the player's own, and what a tap there opens.
 * The room says what is for sale; the réis waiting at one's own stall are in the player's doc, for nobody else to see.
 */
export class GateStalls implements NameNeighbour {
  private readonly stalls: Stall[] = []
  private readonly desk: StallDesk
  private balloon?: SignBalloon

  constructor(private readonly parts: GateStallsParts) {
    this.desk = new StallDesk(parts)
  }

  /** A stall stands on the map: from the start, or with a gate raised since. */
  add(piece: MapPiece, image: Phaser.GameObjects.Image, gates: readonly TrailGate[]): void {
    if (piece.piece !== TRAIL_PIECE.stall) return
    const gate = gates.find(({ farm }) => {
      const spot = stallSpotOf(this.parts.map, farm)
      return spot?.x === piece.position.x && spot.y === piece.position.y
    })
    if (!gate) return
    const { scene, lists, light } = this.parts
    const told = this.toldOf(gate.farm)
    const goods = readGoods(told)
    this.stalls.push({ gate, piece, figure: new StallFigure(scene, image, lists, light, goods), told, goods })
    if (gate.kind !== TRAIL_GATE_KIND.own) return
    const { balloon } = GATE_STALL
    const foot = tileToWorld(piece.position.x, piece.position.y, vec2())
    const rest = { x: Math.round(foot.x) + balloon.at.x, y: Math.round(foot.y) + balloon.at.y }
    this.balloon = new SignBalloon(scene, balloon.icon, balloon, () => rest)
    if (this.earnings > 0) this.balloon.raise(false)
  }

  /** Once a frame. */
  update(): void {
    for (const stall of this.stalls) {
      const told = this.toldOf(stall.gate.farm)
      if (told === stall.told) continue
      stall.told = told
      stall.goods = readGoods(told)
      stall.figure.show(stall.goods)
      this.desk.goodsChanged(stall.gate.farm, stall.goods)
    }
    this.updateBalloon()
  }

  /** Where the stalls in this view stand, awning to foot, and the coin over the player's own (world px): no plaque hides them. */
  boxesIn(view: Phaser.Geom.Rectangle): TagBox[] {
    const stalls: TagBox[] = this.stalls
      .map(({ figure }) => figure.image.getBounds())
      .filter((bounds) => Phaser.Geom.Rectangle.Overlaps(view, bounds))
    return this.balloon?.isUp ? [...stalls, this.balloon.box] : stalls
  }

  /** The players' names keep off the signs and the goods. */
  appendToNames(around: NameSurroundings): void {
    around.boxes.push(...this.boxesIn(this.parts.scene.cameras.main.worldView))
  }

  /** Whether the coin over the player's own stall is under this world point. */
  isCoinAt(x: number, y: number): boolean {
    return this.balloon?.isAt(x, y, GATE_STALL.balloon.tapPadPx) ?? false
  }

  /** The player's own stall's piece. */
  get ownPiece(): MapPiece | undefined {
    return this.own?.piece
  }

  /** Where the farmer goes to use this stall: the first place nobody stands at (their feet, world px). */
  placeAt({ position }: MapPiece, feet: readonly Vec2[]): Vec2 {
    const { standAt, standApartTiles } = GATE_STALL
    const others = feet.map((foot) => worldToTile(foot.x, foot.y, vec2()))
    const places = standAt.map(({ u, v }) => vec2(position.x + u, position.y + v))
    const isFree = (place: Vec2) =>
      others.every((other) => Math.hypot(other.x - place.x, other.y - place.y) >= standApartTiles)
    return places.find(isFree) ?? places[0]!
  }

  collect(): void {
    if (this.earnings > 0) this.desk.collectWithSlip()
  }

  pieceOf(pieceId: number | undefined): MapPiece | undefined {
    return this.stallOf(pieceId)?.piece
  }

  /** Whose stall it is, while it has nothing for them to buy; undefined for one that opens. */
  closedOwner(pieceId: number | undefined): string | undefined {
    const stall = this.stallOf(pieceId)
    return stall && stall !== this.own && stall.goods.length === 0 ? stall.gate.owner : undefined
  }

  /** The farmer stands at the stall: its owner's sheet, or a buyer's. */
  open(pieceId: number | undefined): void {
    const stall = this.stallOf(pieceId)
    if (!stall) return
    if (stall === this.own) return this.desk.openOwn()
    const { farm, owner } = stall.gate
    this.desk.visit({ farm, owner, goods: () => stall.goods, head: () => stall.headKey })
    void this.paintHead(stall)
  }

  /** The bubbles are over this piece: its coin steps aside. */
  setSelected(pieceId: number | undefined): void {
    this.balloon?.setHidden(pieceId !== undefined && pieceId === this.own?.piece.id)
  }

  owns(gameObject: Phaser.GameObjects.GameObject): boolean {
    return this.desk.owns(gameObject)
  }

  /** The sales slip is on the screen. */
  get noteOpen(): boolean {
    return this.desk.noteOpen
  }

  /** Every stall, by farm (scripted checks). */
  shown(): { farm: string; open: boolean; own: boolean; u: number; v: number }[] {
    return this.stalls.map((stall) => ({
      farm: stall.gate.farm,
      open: stall.figure.isOpen,
      own: stall === this.own,
      u: stall.piece.position.x,
      v: stall.piece.position.y,
    }))
  }

  /** Where the coin stands in the world, while it shows (scripted checks). */
  coinAt(): { x: number; y: number } | null {
    return this.balloon?.isUp ? this.balloon.centre : null
  }

  private get own(): Stall | undefined {
    return this.stalls.find(({ gate }) => gate.kind === TRAIL_GATE_KIND.own)
  }

  private get earnings(): number {
    return stallEarnings(this.parts.store.doc)
  }

  private stallOf(pieceId: number | undefined): Stall | undefined {
    return this.stalls.find(({ piece }) => piece.id === pieceId)
  }

  private updateBalloon(): void {
    const { balloon } = this
    const waits = this.earnings > 0
    if (!balloon || waits === balloon.isUp) return
    if (!waits) return balloon.lower(true)
    balloon.raise(true)
    const { x, y } = balloon.centre
    if (this.parts.scene.cameras.main.worldView.contains(x, y)) this.parts.audio.play(SOUND.coin)
  }

  private async paintHead(stall: Stall): Promise<void> {
    if (stall.headKey || !stall.gate.look) return
    stall.headKey = await gateHead(this.parts.scene, stall.gate.look)
    if (this.parts.scene.scene.isActive()) this.desk.refresh()
  }

  private toldOf(farm: string): string | undefined {
    return (this.parts.room.state as { stalls?: ReadonlyMap<string, string> }).stalls?.get(farm)
  }
}

function readGoods(told: string | undefined): readonly StallGoods[] {
  return told === undefined ? [] : (JSON.parse(told) as StallGoods[])
}
