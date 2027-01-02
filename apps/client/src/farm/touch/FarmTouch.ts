import {
  atDensity,
  cropOfSeed,
  isPointInPolygon,
  REPAIR_ID,
  type RepairId,
  SECOND_BICA_ID,
  SECOND_GARDEN_SIGN_ID,
  tileToWorld,
  vec2,
  type Vec2,
} from '@ff2/shared'
import type Phaser from 'phaser'
import { SOUND } from '../../constants/audio'
import { ACTION, DOUBLE_TAP_MS, GARDEN_SIGN_TARGET, GROUND_BUBBLE_LIFT_PX } from '../../constants/interaction'
import { SHOP_TEXT } from '../../constants/shop'
import { DoubleTap } from '../../interaction/DoubleTap'
import type { ChosenAction, Interactable } from '../../interaction/Interactable'
import type { Cell } from '../../interaction/SoilPainter'
import { pieceCoversPoint } from '../../world/pieceOpacity'
import { RepairPieces } from '../RepairPieces'
import { SITE } from '../WorkSite'
import { BubbleNotes } from './BubbleNotes'
import { BubbleOffer, WORKBENCH_TARGET } from './BubbleOffer'
import { FarmChoices } from './FarmChoices'
import { FarmGestures } from './FarmGestures'
import type { FarmTouchParts } from './FarmTouchParts'
import { HeldTool } from './HeldTool'
import { PlotTouch } from './PlotTouch'
import { SeedArc } from './SeedArc'
import { VisitLock } from './VisitLock'

/** The broken bridge's name hangs under its bubble: this much higher, it stays clear of the drawing. */
const BRIDGE_NAME_LIFT_PX = atDensity(22)

/** How high over its foot a tree's trunk still takes the tap for itself. */
const TRUNK_TAP_PX = atDensity(16)

type Over = readonly Phaser.GameObjects.GameObject[]

/**
 * What a touch does with the farm's own things, beside what `scenes/base/MapScene` does with one on every map: two taps on
 * a ripe plot, what is ready taken at once, and the bubbles of what was tapped. Its parts do the rest.
 */
export class FarmTouch {
  /** The tool, the seed or the fence in the farmer's hand. */
  readonly held: HeldTool
  readonly gestures: FarmGestures
  readonly seeds: SeedArc
  readonly plots: PlotTouch
  /** Which bubbles the farm's things offer. */
  readonly offers: BubbleOffer
  /** What a chosen bubble does. */
  readonly choices: FarmChoices
  private readonly notes: BubbleNotes
  private readonly visit: VisitLock
  private lastTapped: Interactable | undefined
  private readonly doubleTap = new DoubleTap(DOUBLE_TAP_MS)

  constructor(private readonly parts: FarmTouchParts) {
    this.held = new HeldTool(parts)
    this.gestures = new FarmGestures(parts, this.held)
    this.seeds = new SeedArc(parts)
    this.plots = new PlotTouch(parts)
    this.offers = new BubbleOffer(parts, this.plots)
    this.visit = new VisitLock(parts)
    this.notes = new BubbleNotes(parts, this.visit)
    this.choices = new FarmChoices(
      parts,
      this.held,
      this.seeds,
      this.plots,
      (thing, use) => this.walkToUse(thing, use),
      () => this.lastTapped,
    )
  }

  /** Whether a tap there is off the beds of the greenhouse he is in, where what he holds never works. */
  isOffBeds(tile: Vec2): boolean {
    const inside = this.parts.interior?.estufa
    if (!inside || !this.parts.painter.isHolding) return false
    return !inside.map.zones.some((zone) => isPointInPolygon(tile.x, tile.y, zone.area))
  }

  /** Whether the tool in hand works the cell there: the tap is the tool's then. */
  worksAt(tile: Vec2): boolean {
    const { painter, workFlow } = this.parts
    return painter.isHolding && !!painter.action && workFlow.worksCell(this.plots.cellAt(tile), painter.action)
  }

  /**
   * A tap on the farm's own things: the tool in hand marks the cell, a second tap on a ripe plot harvests it, and what is
   * ready is taken at once. False when it is a tap as on any map, which opens the bubbles of what is there.
   */
  tap(tile: Vec2, { x: worldX, y: worldY }: Vec2, over: Over): boolean {
    const p = this.parts
    const estufa = p.interior?.estufa
    const cell = this.plots.cellAt(tile)
    const painted = p.painter.tap(cell)
    if (painted === 'putDown') this.held.putToolAway()
    if (painted !== 'none') return true
    if (this.doubleTap.tap(cell, p.scene.time.now) && this.tapTwice(tile, cell, over)) return true
    // A tap beside open bubbles only closes them (Lucas, 2026-12-10): the next tap opens new ones.
    if (p.bubbles.isOpen) {
      if (!p.bubbles.isTurning && !p.bubbles.isAsking) p.bubbles.close()
      return true
    }
    if (estufa) {
      const farmer = p.interactions.ownFarmer?.(worldX, worldY)
      p.showBubbles({ ...this.plots.plotAt(cell), ...(farmer && { farmer }) })
      return true
    }
    return !!p.jar()?.tap(over) || this.tapReady(worldX, worldY)
  }

  /** The second tap on the same spot: the machine that is ready, or the harvest. */
  private tapTwice(tile: Vec2, cell: Cell, over: Over): boolean {
    const p = this.parts
    const bench = p.bench()
    if (
      bench?.ready &&
      this.lastTapped?.target === WORKBENCH_TARGET &&
      p.interactions.at(tile, over)?.target === this.lastTapped.target
    ) {
      p.bubbles.close()
      this.walkToUse(this.lastTapped, () => bench.collect())
      return true
    }
    if (!p.plots?.isRipe(cell.u, cell.v)) return false
    p.bubbles.close()
    p.workFlow.markCell(cell, ACTION.harvest)
    return true
  }

  /** What the nursery, the mill, the workbench or the oven holds ready, under its balloon, is fetched with no bubbles. */
  private tapReady(worldX: number, worldY: number): boolean {
    const p = this.parts
    const nursery = p.nursery()
    if (nursery?.isReadyAt(worldX, worldY)) {
      this.fetch(nursery.pieceId, () => {
        if (p.store.doc.nursery) nursery.use()
      })
      return true
    }
    const mill = p.monjolo()
    if (mill?.isReadyAt(worldX, worldY)) {
      this.fetch(mill.pieceId, () => mill.collect())
      return true
    }
    const bench = p.bench()
    if (bench?.isReadyAt(worldX, worldY)) {
      this.fetch(bench.pieceId, () => bench.collect())
      return true
    }
    const oven = p.oven()
    if (!oven?.isReadyAt(worldX, worldY)) return false
    this.fetch(oven.pieceId, () => oven.takeReady())
    return true
  }

  private fetch(pieceId: number, use: () => void): void {
    const target = this.parts.interactions.onPiece(pieceId)
    if (target) this.walkToUse(target, use)
  }

  /** What a tap is on. Only the opaque pixels of a sign under a tree crown take it; the trunk still offers the axe. */
  targetAt(tile: Vec2, { x, y }: Vec2, over: Over): Interactable | undefined {
    const p = this.parts
    const target = p.interactions.at(tile, over)
    if (!target?.actions.includes(ACTION.chop) || target.pieceId === undefined) return target
    const tree = p.interactions.imageOf(target.pieceId)
    if (!tree || y >= tree.y - TRUNK_TAP_PX) return target
    for (const gate of [p.gardenGate(), p.gardenGate(SECOND_GARDEN_SIGN_ID)])
      if (gate?.fence.sign.visible && pieceCoversPoint(gate.fence.sign, x, y))
        return p.interactions.onPiece(gate.fence.signPiece.id) ?? target
    return target
  }

  /** A greyed-out bubble was tapped (Plantar with no seeds, Aumentar out of reach): it shook; the refusal's sound. */
  onBubbleRefused(choice: ChosenAction): void {
    if (choice.machine) {
      this.parts.bubbles.close()
      this.parts.bench()?.inspect(choice.machine)
      return
    }
    if (choice.action === ACTION.plant && choice.seedId) {
      const unlockLevel = cropOfSeed(choice.seedId)?.unlockLevel
      if (unlockLevel !== undefined && this.parts.store.doc.progress.level < unlockLevel) {
        this.parts.audio.play(SOUND.denied)
        this.parts.toast.show(SHOP_TEXT.plantLocked(unlockLevel), choice.seedId)
        return
      }
    }
    if (this.visit.locks(choice.action)) this.visit.refuse(choice.action)
    else if (choice.action === ACTION.growGarden) this.parts.gardenGate(choice.pieceId)?.refused()
    else if (choice.action === ACTION.growChest) this.parts.chestGrowth()?.refused()
    else {
      this.parts.audio.play(SOUND.denied)
      if (choice.action === ACTION.fish) this.parts.fishing?.refuseLocked()
      if (choice.action === ACTION.water) this.parts.feedback.emit('canRefused', {})
    }
  }

  /** Opens the bubbles of what was picked out at a cell. */
  open(visible: Interactable, cell: Cell): void {
    // Move only this presentation. The original anchor remains available for a second tap.
    const repair = RepairPieces.repairOfTarget(visible.target)
    const shown = repair ? { ...visible, anchor: this.repairAnchor(repair, visible.anchor, cell) } : visible
    const selection =
      repair === 'bica'
        ? {
            ...shown,
            onSelection: (selected: boolean) => {
              shown.onSelection?.(selected)
              this.parts
                .gardenGate(shown.pieceId)
                ?.showBicaRange(
                  selected
                    ? ((shown.pieceId === SECOND_BICA_ID
                        ? this.parts.repairs()?.secondLevel
                        : this.parts.repairs()?.bicaLevel) ?? 0)
                    : 0,
                )
            },
          }
        : shown
    this.lastTapped = selection
    this.parts.bubbles.show(selection, this.notes.counts(shown), this.notes.extras(shown))
    if (shown.target === GARDEN_SIGN_TARGET) this.parts.gardenGate(shown.pieceId)?.tapped()
  }

  /**
   * Where a repair piece's bubbles open: clear of its scaffold, or of the bica's channel and the bridge. The farmhouse
   * is taller than most views, so its bubbles open where the finger landed (#201).
   */
  private repairAnchor(repair: RepairId, top: Vec2, cell: Cell): Vec2 {
    if (repair === REPAIR_ID.casa) {
      const at = tileToWorld(cell.u + 0.5, cell.v + 0.5, vec2())
      return vec2(at.x, at.y - GROUND_BUBBLE_LIFT_PX)
    }
    if (repair === REPAIR_ID.bica || this.parts.repairs()?.workingOn(repair))
      return vec2(top.x, top.y - SITE.bubbleLift)
    return vec2(top.x, top.y - (repair === REPAIR_ID.ponte ? BRIDGE_NAME_LIFT_PX : 0))
  }

  /** Walks up to the nearest side of the piece the bubbles opened on, then uses it. */
  private walkToUse({ pieceId, tile }: Pick<ChosenAction, 'pieceId' | 'tile'>, use: () => void): void {
    const piece = this.parts.map.pieces.find((candidate) => candidate.id === pieceId)
    this.parts.walkBeside(piece ?? { position: tile }, use)
  }
}
