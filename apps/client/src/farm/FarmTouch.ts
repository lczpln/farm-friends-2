import { DURATION_ICON } from '../ui/duration'
import { machineActions } from '../edit/machineActions'
import type { Nursery } from './Nursery'
import type { Oven } from './Oven'
import type { Monjolo } from './Monjolo'
import type { Workbench } from './Workbench'
import type { FarmInterior } from './FarmInterior'
import {
  atDensity,
  countOf,
  type FenceItemId,
  guardDogBy,
  FOOTPRINT_HALF_SIZE_TILES,
  cropOfSeed,
  tileToWorld,
  WORKBENCH_FRAME,
  isPointInPolygon,
  isRiverOpen,
  doorCentre,
  FARM_PIECE,
  SECOND_BICA_ID,
  SECOND_GARDEN_SIGN_ID,
  REPAIR_ID,
  RIVER_DOOR,
  treeForSapling,
  isFruitTreeToFell,
  isTreeSeedId,
  WATERING_CAN_CHARGES,
  worldToTile,
  vec2,
  type GameMap,
  type MapDoor,
  type PlotView,
  type RepairId,
  type UsePlace,
  type Vec2,
  WORK_REACH_TILES,
} from '@ff2/shared'
import type { Room } from '@colyseus/sdk'
import type Phaser from 'phaser'
import type { GameAudio } from '../audio/GameAudio'
import type { ChoreTaps } from '../chores/ChoreTaps'
import type { FarmerChores } from '../chores/FarmerChores'
import { SITE } from './WorkSite'
import { SOUND } from '../constants/audio'
import { TAP_MAX_TRAVEL_ART_PX } from '../constants/input'
import { FISHING_TEXT } from '../constants/fishing'
import { SHOP_TEXT } from '../constants/shop'
import {
  ACTION,
  ACTION_ICONS,
  ACTIONS_BY_TARGET,
  GROUND_BUBBLE_LIFT_PX,
  BUBBLE_LOCKED,
  DOOR_TARGET_PREFIX,
  DOUBLE_TAP_MS,
  GARDEN_SIGN_TARGET,
  PAINT_ACTIONS,
  REPAIR_TARGET_PREFIX,
  WORK_STAND_TILES,
  ZONE_KIND,
  type ActionId,
} from '../constants/interaction'
import { isWildAction, toolTierIcon, WILD_TEXT, type WildAction } from '../constants/wilds'
import { isLockedOnVisit, lockedLineIsFishing, takesLuck, visitorPlotAction } from './visitorRules'
import { FENCE_TARGET } from '../constants/fence'
import type { Player } from '../entities/Player'
import type { FishingSpot } from '../fishing/FishingSpot'
import { rodLook, type RodInHand } from '../fishing/RodInHand'
import type { CameraPan } from '../input/CameraPan'
import type { ActionBubbles, ActionCounts, ActionExtras } from '../interaction/ActionBubbles'
import { DoubleTap } from '../interaction/DoubleTap'
import type { BubbleOption, ChosenAction, Interactable } from '../interaction/Interactable'
import type { Interactions } from '../interaction/Interactions'
import type { Cell, SoilPainter } from '../interaction/SoilPainter'
import { requestTravel } from '../net/requestTravel'
import type { SceneReactions } from '../reactions/SceneReactions'
import type { SceneHorses } from '../horses/SceneHorses'
import type { PorchJar } from '../jar/PorchJar'
import type { GameFeedback } from '../state/GameFeedback'
import type { PlayerStore } from '../state/PlayerStore'
import type { GiftFlow } from '../ui/friends/GiftFlow'
import type { BagPanel } from '../ui/BagPanel'
import type { EnergyCostTag } from '../ui/EnergyCostTag'
import type { FarmerPin } from '../ui/FarmerPin'
import type { FarmHud } from '../ui/FarmHud'
import type { ToolChip, ToolLook } from '../ui/hud/ToolChip'
import type { LevelUpCelebration } from '../ui/levelUp/LevelUpCelebration'
import type { TakenOverPanel } from '../ui/TakenOverPanel'
import type { Toast } from '../ui/kit/Toast'
import { pieceCoversPoint } from '../world/pieceOpacity'
import { doorOfTarget, fadeToMap } from '../world/travel'
import type { WorldWalker } from '../world/WorldWalker'
import type { WorkQueue } from '../work/WorkQueue'
import type { CropLayer } from './CropLayer'
import type { DaniloOnFarm } from './DaniloOnFarm'
import type { GardenGate } from './GardenGate'
import type { FarmPlots } from './FarmPlots'
import type { FarmSession } from './FarmSession'
import type { FarmFence } from './fence/FarmFence'
import type { ChestGrowth } from './ChestGrowth'
import type { FarmSites } from './FarmSites'
import type { FarmThefts } from './FarmThefts'
import type { LuckErrands, LuckyPlant } from './LuckErrands'
import type { Loot, TheftErrands } from './TheftErrands'
import type { FarmWorkFlow } from './FarmWorkFlow'
import type { AreaControl } from './AreaControl'
import { AREA_TOOL_OF } from '../constants/workArea'
import { isSpent } from './heldSpent'
import { RECENT_SEEDS } from './RecentSeeds'
import { onlySeed, plantCount, seedArcPages, seedBubbleOptions } from './seedBag'
import type { CedinhoTour } from './CedinhoTour'
import type { FarmMailbox } from './FarmMailbox'
import { RepairPieces } from './RepairPieces'

/** The mailbox's bubbles target (#289). */
/** Locked bubbles whose usual icon turns into a blank disc when greyed (a coin): the thing itself instead (#439). */
const LOCKED_ICON_ON_VISIT: Partial<Record<ActionId, string>> = { [ACTION.ship]: 'caixote' }
const MAILBOX_TARGET = `piece:${FARM_PIECE.mailbox}`

/** The bridge's deck, which is the door to the river, and the bridge's own drawing (#275). */
const BRIDGE_DOOR_TARGET = `${DOOR_TARGET_PREFIX}${RIVER_DOOR}`
const BRIDGE_REPAIR_TARGET = `${REPAIR_TARGET_PREFIX}${REPAIR_ID.ponte}`
/** The broken bridge's name hangs under its bubble: this much higher, it stays clear of the drawing. */
const BRIDGE_NAME_LIFT_PX = atDensity(22)

/** What a tool taken from the Bolsa was chosen on (no bubble opened). */
const BAG_TARGET = 'bag'

const PIECE_TARGET_PREFIX = 'piece:'

/** What "Cortar" on a fruit tree turns into: the same axe, blushing, with what is lost under it. */
const FELL_FRUIT_TREE_BUBBLES: BubbleOption[] = [
  { action: ACTION.walk, iconId: ACTION_ICONS.walk },
  { action: ACTION.chop, iconId: ACTION_ICONS.chop, risky: true, confirmed: true, caption: WILD_TEXT.fellFruitTree },
]

/** Whether an action takes a planted fruit tree out. */
function fellsFruitTree({ target, action }: Pick<ChosenAction, 'target' | 'action'>): boolean {
  return action === ACTION.chop && isFruitTreeToFell(target.slice(PIECE_TARGET_PREFIX.length))
}

/** The cell a tile point falls in. */
export const cellOf = (u: number, v: number): Cell => ({ u: Math.floor(u), v: Math.floor(v) })

export interface FarmTouchParts {
  interior?: FarmInterior
  scene: Phaser.Scene
  map: GameMap
  session: FarmSession
  room: Room | undefined
  store: PlayerStore
  player: Player
  audio: GameAudio
  feedback: GameFeedback
  /** The owner's plots; a visitor only walks. */
  plots: FarmPlots | undefined
  crops: CropLayer
  interactions: Interactions
  bubbles: ActionBubbles
  painter: SoilPainter
  work: WorkQueue
  walker: WorldWalker
  pan: CameraPan
  /** What the farmer was told to do, and what taps on it mean. */
  chores: FarmerChores
  choreTaps: ChoreTaps
  fishing: FishingSpot | undefined
  /** The rod between casts. */
  rod: RodInHand
  sites: FarmSites
  workFlow: FarmWorkFlow
  chip: ToolChip
  costTag: EnergyCostTag
  hud: FarmHud
  bag: BagPanel
  /** The gift paper over the Bolsa (#195). */
  gifts: GiftFlow
  farmerPin: FarmerPin
  levelUp: LevelUpCelebration
  takenOver: TakenOverPanel
  toast: Toast
  danilo: () => DaniloOnFarm | undefined
  /** Tio Cedinho's tour box and its Pular button (#137). */
  tour: () => CedinhoTour | undefined
  /** The garden gate's sign and its show (#139). */
  gardenGate: (pieceId?: number) => GardenGate | undefined
  /** The Baú's next step, paid beside it (#409). */
  chestGrowth: () => ChestGrowth | undefined
  /** The owner's mailbox and its letters (#289). */
  mailbox: () => FarmMailbox | undefined
  /** The jar on the porch and what it says (#206). */
  jar: () => PorchJar | undefined
  /** Tio Cedinho's broken pieces on the farm (#272). */
  repairs: () => RepairPieces | undefined
  /** Thefts between friends (#191): the bars, the owner's catch. */
  thefts: () => FarmThefts | undefined
  /** What a visitor was told to take; none on one's own farm. */
  theftErrands: TheftErrands | undefined
  /** The good luck powder a visitor throws; none on one's own farm. */
  luckErrands: LuckErrands | undefined
  /** The work area of the hoe and the can (#401): its pick and its outline. */
  area: () => AreaControl | undefined
  /** Keep name-sheet taps out of the farm after a save or close. */
  dogNameOwns: (o: Phaser.GameObjects.GameObject) => boolean
  nameDog: () => void
  monjolo: () => Monjolo | undefined
  nursery: () => Nursery | undefined
  oven: () => Oven | undefined
  bench: () => Workbench | undefined
  /** The decoration fence: laid with the stack in hand, stored by its bubbles. */
  fence: () => FarmFence | undefined
  move: (pieceId: number) => void
  storeDecoration: (pieceId: number) => void
  decorate: (id: number) => void
  finishLookout: () => boolean
  /** The world cannot be played now, e.g. while editing or reconnecting. */
  playBlocked: () => boolean
  /** Walks the farmer to a ground point (tiles), then calls back. A walk order drops pending work. */
  walkTo: (u: number, v: number, onArrival?: () => void) => boolean
  /** Walks the farmer to the nearest place beside something, then uses it. */
  walkBeside: (place: UsePlace, use: () => void) => boolean
  /** The horses in the yard, and the player's own ride (#888). */
  horses: SceneHorses
  reactions: SceneReactions
}

/**
 * What a touch (or E/Space) does on the farm: taps open bubbles, a chosen bubble walks, clears, fishes, draws water,
 * opens the box or holds a tool that paints cells as the finger drags.
 */
export class FarmTouch {
  /** The last action chosen in the bubbles (scripted checks). */
  lastAction: ChosenAction | undefined
  private lastTapped: Interactable | undefined
  /** The planting arc's pages of seeds, and the one it shows. */
  private seedPages: BubbleOption[][] = []
  private seedPage = 0
  private readonly doubleTap = new DoubleTap(DOUBLE_TAP_MS)
  private readonly scratch = vec2()
  /** A visitor was told once that clearing a friend's farm is not theirs (#405). */
  private toldLocked = false

  constructor(private readonly parts: FarmTouchParts) {}

  /** The pan starts on empty ground only: not on a bubble, the HUD, a panel or Danilo's note. */
  startsOnUi(over: readonly Phaser.GameObjects.GameObject[]): boolean {
    const p = this.parts
    // A tab or row can destroy its own hit target before this pointer-up reaches the scene.
    if (p.mailbox()?.isOpen) return true
    return over.some(
      (o) =>
        p.dogNameOwns(o) ||
        p.bench()?.owns(o) ||
        p.bubbles.owns(o) ||
        p.chip.owns(o) ||
        p.hud.owns(o) ||
        p.bag.owns(o) ||
        p.gifts.owns(o) ||
        p.farmerPin.owns(o) ||
        p.thefts()?.chase.owns(o) ||
        p.levelUp.owns(o) ||
        p.takenOver.owns(o) ||
        (p.danilo()?.owns(o) ?? false) ||
        (p.area()?.owns(o) ?? false) ||
        (p.tour()?.owns(o) ?? false) ||
        (p.fishing?.lesson?.owns(o) ?? false) ||
        p.gardenGate()?.owns(o) ||
        p.gardenGate(SECOND_GARDEN_SIGN_ID)?.owns(o) ||
        (p.mailbox()?.owns(o) ?? false),
    )
  }

  /**
   * The ground point (tiles) a tap is for, or undefined when something else took it: a tap on a bubble or the HUD is
   * theirs, and a drag that panned is not a tap.
   */
  groundOf(worldX: number, worldY: number, over: readonly Phaser.GameObjects.GameObject[]): Vec2 | undefined {
    const p = this.parts
    if (!p.pan.consumedGesture && !p.playBlocked() && p.thefts()?.chase.tap(over)) {
      p.bubbles.close()
      return undefined
    }
    if (p.pan.consumedGesture || this.startsOnUi(over)) return undefined
    p.thefts()?.chase.cancel()
    if (p.finishLookout()) return undefined
    if (p.playBlocked()) return undefined
    // A tap beside the open fan of work areas only closes it (#401).
    if (p.area()?.fanOpen) {
      p.area()!.closeFan()
      return undefined
    }
    if (p.bag.isOpen) {
      p.bag.close()
      return undefined
    }
    if (p.hud.isMenuOpen) {
      p.hud.closeMenu()
      return undefined
    }
    const tile = worldToTile(worldX, worldY, this.scratch)
    const inside = p.interior?.estufa
    if (
      inside &&
      p.painter.isHolding &&
      !inside.map.zones.some((zone) => isPointInPolygon(tile.x / inside.scale, tile.y / inside.scale, zone.area))
    ) {
      this.putToolAway()
      return undefined
    }
    // In a building every tap is the room's, so the numbers over what is there come first.
    const isInside = p.interior?.inside ?? false
    if (isInside && this.tapNumber(worldX, worldY, tile, over)) return undefined
    if (!p.jar()?.isUnder(over) && p.interior?.tap(tile, worldX, worldY)) return undefined
    const estufa = p.interior?.estufa
    if (estufa) {
      tile.x /= estufa.scale
      tile.y /= estufa.scale
    }
    // With the fence in hand the finger lays it; its lines were drawn from the moment it went down.
    if (this.laysFence) return undefined
    if (!isInside && this.tapNumber(worldX, worldY, tile, over)) return undefined
    return tile
  }

  /**
   * A tap on the ground with no rod in hand (`fishing/fishingTaps`). It never walks by itself: it opens bubbles where it
   * landed, "walk" first (Lucas, 2026-12-05). Two taps on a ripe plot harvest it.
   */
  onGroundTap(tile: Vec2, worldX: number, worldY: number, over: readonly Phaser.GameObjects.GameObject[]): void {
    const p = this.parts
    const estufa = p.interior?.estufa
    const cell = cellOf(tile.x, tile.y)
    const painted = p.painter.tap(cell)
    if (painted === 'putDown') this.putToolAway()
    if (painted !== 'none') return
    const double = this.doubleTap.tap(cell, p.scene.time.now)
    const bench = p.bench()
    if (
      double &&
      bench?.ready &&
      this.lastTapped?.target === 'piece:' + WORKBENCH_FRAME &&
      p.interactions.at(tile, over)?.target === this.lastTapped.target
    ) {
      p.bubbles.close()
      this.walkToUse(this.lastTapped, () => bench.collect())
      return
    }
    if (double && p.plots?.isRipe(cell.u, cell.v)) {
      p.bubbles.close()
      p.workFlow.markCell(cell, ACTION.harvest)
      return
    }
    // A tap beside open bubbles only closes them (Lucas, 2026-12-10): the next tap opens new ones.
    if (p.bubbles.isOpen) {
      if (!p.bubbles.isTurning && !p.bubbles.isAsking) p.bubbles.close()
      return
    }
    if (estufa) {
      this.openBubbles({ ...this.plotAt(cell), farmer: p.interactions.ownFarmer?.(worldX, worldY) }, cell)
      return
    }
    if (p.jar()?.tap(over)) return
    const nursery = p.nursery()
    if (nursery?.isReadyAt(worldX, worldY)) {
      const target = p.interactions.onPiece(nursery.pieceId)
      if (target)
        this.walkToUse(target, () => {
          if (p.store.doc.nursery) nursery.use()
        })
      return
    }
    const oven = p.oven()
    if (oven?.isReadyAt(worldX, worldY)) {
      const target = p.interactions.onPiece(oven.pieceId)
      if (target)
        this.walkToUse(target, () => {
          oven.takeReady()
        })
      return
    }
    let target = p.interactions.at(tile, over)
    // Only the opaque pixels of a sign under a tree crown take the tap. The trunk still offers the axe.
    if (target?.actions.includes(ACTION.chop) && target.pieceId !== undefined) {
      const tree = p.interactions.imageOf(target.pieceId)
      if (tree && worldY < tree.y - atDensity(16)) {
        for (const gate of [p.gardenGate(), p.gardenGate(SECOND_GARDEN_SIGN_ID)]) {
          if (gate?.fence.sign.visible && pieceCoversPoint(gate.fence.sign, worldX, worldY)) {
            target = p.interactions.onPiece(gate.fence.signPiece.id) ?? target
            break
          }
        }
      }
    }
    if (target) this.openBubbles(target, cell)
  }

  /** A tap on the number of something that waits picks the thing out and opens its bubbles (Lucas 2026-12-25). */
  private tapNumber(x: number, y: number, tile: Vec2, over: readonly Phaser.GameObjects.GameObject[]): boolean {
    const p = this.parts
    // A tap beside open bubbles only closes them, on a number too.
    if (!p.chores.isBusy || p.bubbles.isOpen || p.jar()?.isUnder(over)) return false
    const { action, isHolding } = p.painter
    // In the field the tap belongs to the tool in hand.
    if (isHolding && action && p.workFlow.worksCell(cellOf(tile.x, tile.y), action)) return false
    const numbered = p.choreTaps.numberAt(x, y, over)
    if (!numbered) return false
    if (isHolding || p.rod.isHeld) this.putToolAway()
    this.openBubbles(numbered, cellOf(numbered.tile.x, numbered.tile.y))
    return true
  }

  /** E or Space: a beat of the fight while fishing, else the bubbles of the nearest thing. */
  onActionKey(): void {
    const p = this.parts
    if (p.playBlocked()) return
    if (p.fishing?.ownsTap) p.fishing.tap()
    else if (p.interior?.inside) p.interior.showDoor()
    else if (!p.rod.isHeld) this.openNearest()
  }

  /**
   * A finger (or the mouse button) went down: with the hoe or the can in hand, the area it would work shows under it
   * with its cost before it lifts (#401).
   */
  get feeding() {
    return this.parts.interior?.coop.painting
  }
  onPointerDown(pointer: Phaser.Input.Pointer, over: readonly Phaser.GameObjects.GameObject[]): void {
    const p = this.parts
    if (this.laysFence) {
      // A second finger moves the view: the line under the first one is given up.
      if (p.pan.consumedGesture) p.fence()?.laying.cancel()
      else if (!p.playBlocked() && !p.bag.isOpen && !p.hud.isMenuOpen && !this.startsOnUi(over))
        p.fence()?.laying.down(pointer)
      return
    }
    if (this.feeding && p.interior && !p.playBlocked() && !this.startsOnUi(over)) {
      const point = pointer.positionToCamera(p.scene.cameras.main) as Phaser.Math.Vector2
      p.interior.coop.drag(point.x, point.y, p.interior.roomScale)
      return
    }
    if (p.playBlocked() || !p.painter.isHolding || this.startsOnUi(over)) return
    p.area()?.showAt(pointer)
  }

  /** The mouse wheel over the field steps the hoe's or the can's area (#401). */
  onWheel(deltaY: number): boolean {
    return !this.parts.playBlocked() && !!this.parts.area()?.wheel(deltaY)
  }

  /**
   * One finger down and travelling while painting: mark the cell under it. Two fingers pan instead. A mouse moving
   * with no button down carries the area's outline (#401).
   */
  onPointerMove(pointer: Phaser.Input.Pointer): void {
    const p = this.parts
    if (this.laysFence) {
      if (pointer.isDown && !p.pan.consumedGesture) p.fence()?.laying.move(pointer)
      return
    }
    if (!pointer.isDown) {
      if (p.painter.isHolding && !p.playBlocked()) p.area()?.showAt(pointer)
      return
    }
    if (this.feeding && p.interior && !p.playBlocked() && !p.pan.consumedGesture) {
      const point = pointer.positionToCamera(p.scene.cameras.main) as Phaser.Math.Vector2
      p.interior.coop.drag(point.x, point.y, p.interior.roomScale)
      return
    }
    if (!p.painter.paintsOnDrag || p.pan.consumedGesture) return
    if (Math.hypot(pointer.x - pointer.downX, pointer.y - pointer.downY) <= TAP_MAX_TRAVEL_ART_PX) return
    p.area()?.hide()
    p.bubbles.close()
    const world = pointer.positionToCamera(p.scene.cameras.main) as Phaser.Math.Vector2
    const tile = worldToTile(world.x, world.y, this.scratch)
    const scale = p.interior?.estufa?.scale ?? 1
    p.painter.dragOver(cellOf(tile.x / scale, tile.y / scale))
    p.costTag.show(p.workFlow.markedEnergy(), pointer.x, pointer.y)
  }

  /** The finger lifted: a paint gesture ends, and the energy it counted goes with it. */
  onPointerUp(pointer: Phaser.Input.Pointer): void {
    this.parts.interior?.coop.release()
    const p = this.parts
    if (this.laysFence) {
      if (p.playBlocked()) p.fence()?.laying.cancel()
      else p.fence()?.laying.up(pointer)
      return
    }
    p.area()?.hide()
    p.workFlow.startGesture()
    p.painter.release()
    p.costTag.hide()
  }

  /** The finger went down on a paint bubble. */
  onBubblePress(choice: ChosenAction): void {
    const p = this.parts
    if (!this.isPaint(choice)) return
    p.workFlow.startGesture()
    this.putToolDown()
    // The camera holds still while painting: the farmer starts working at once, and a camera that followed them
    // would slide the ground under the finger.
    p.walker.stopFollowing()
    p.painter.press(choice.action, cellOf(choice.tile.x, choice.tile.y), choice.seedId)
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
    if (this.lockedOnVisit(choice.action)) this.refuseOnVisit(choice.action)
    else if (choice.action === ACTION.growGarden) this.parts.gardenGate(choice.pieceId)?.refused()
    else if (choice.action === ACTION.growChest) this.parts.chestGrowth()?.refused()
    else {
      this.parts.audio.play(SOUND.denied)
      if (choice.action === ACTION.fish) this.parts.fishing?.refuseLocked()
      if (choice.action === ACTION.water) this.parts.feedback.emit('canRefused', {})
    }
  }

  /** A bubble was chosen. */
  onAction(choice: ChosenAction): void {
    const p = this.parts
    const { interior } = p
    if (p.reactions.choose(choice)) return p.audio.play(SOUND.tap)
    if (interior?.press.choose(choice) || interior?.coop.choose(choice) || interior?.stove.choose(choice)) {
      this.lastAction = undefined
      return
    }
    this.lastAction = choice
    if (this.isPaint(choice)) {
      // A tap on a paint bubble: its cell is marked and the tool comes out of the Bolsa into the hand until put away.
      p.painter.release()
      p.audio.play(p.painter.isHolding ? SOUND.toolTaken : SOUND.tap)
      if (p.painter.isHolding) p.chip.show(this.toolLook(choice))
      return
    }
    this.putToolDown()
    if (p.horses.choose(choice)) return p.audio.play(SOUND.tap)
    const { pieceId } = choice
    if (choice.action === ACTION.decorate && pieceId !== undefined)
      return p.horses.onFoot(choice.tile, () => p.decorate(pieceId))
    if (choice.action === ACTION.storeDecoration && choice.pieceId !== undefined)
      return p.storeDecoration(choice.pieceId)
    if (
      (choice.action === ACTION.storeFence || choice.action === ACTION.storeFenceLine) &&
      choice.pieceId !== undefined
    )
      return p.fence()?.store(choice.pieceId, choice.action === ACTION.storeFenceLine)
    if (choice.action === ACTION.sleep || choice.action === ACTION.wake)
      return p.interior?.rest(choice.action === ACTION.sleep)
    if (choice.action === ACTION.enter || choice.action === ACTION.knock) {
      // Standing at the door already he goes through with no walk, which would have dropped what he was told.
      p.chores.clear()
      return p.horses.onFoot(choice.tile, () => p.interior?.walkThrough())
    }
    if (choice.action === ACTION.petDog || choice.action === ACTION.nameDog) {
      if (!this.canNameDog()) return
      const piece = p.map.pieces.find((candidate) => candidate.id === choice.pieceId)
      const dog = piece && guardDogBy(p.store.doc, piece)
      if (!dog) return
      const { position } = dog
      const use = choice.action === ACTION.nameDog ? p.nameDog : () => p.thefts()?.petDog(p.player)
      // Face the dog's muzzle from the side, leaving him visible. A moved house may have that spot blocked.
      const spot = vec2(position.x + 0.75, position.y)
      const isFree = !p.map.collision.isSquareBlocked(spot.x, spot.y, FOOTPRINT_HALF_SIZE_TILES)
      const beside = { position, gap: 0.8, reach: 1.25 }
      return p.horses.onFoot(beside, () => {
        if (isFree && p.walkBeside({ position, spot }, use)) return
        if (!p.walkBeside(beside, use)) p.audio.play(SOUND.denied)
      })
    }
    if (choice.action === ACTION.move && choice.pieceId !== undefined) return p.move(choice.pieceId)
    p.audio.play(SOUND.tap)
    const bench = p.bench()
    if (bench && choice.action === ACTION.takeMachine) this.walkToUse(choice, () => bench.collect())
    else if (bench && choice.action === ACTION.workbench && this.lastTapped) {
      const target = this.lastTapped
      if (choice.machine) bench.inspect(choice.machine)
      else if (bench.countdown) p.toast.show(bench.countdown, DURATION_ICON)
      else this.walkToUse(choice, () => bench.showRecipes(target, p.bubbles))
    } else if (choice.action === ACTION.plant) this.openSeedArc()
    else if (choice.action === ACTION.moreSeeds) this.turnSeedArc()
    else if (choice.action === ACTION.walk) p.walkTo(choice.tile.x, choice.tile.y)
    else if (choice.action === ACTION.dropChore) p.choreTaps.drop(choice.choreId)
    else if (choice.action === ACTION.drawWater) {
      p.sites.goToWell()
    } else if (choice.action === ACTION.ship) this.walkToUse(choice, () => p.sites.openShippingBox())
    else if (choice.action === ACTION.crateBuy) {
      this.walkToUse(choice, () => p.sites.openSeedCrate())
    } else if (choice.action === ACTION.fish) p.sites.goFishing(choice.tile)
    else if (isWildAction(choice.action) && choice.pieceId !== undefined) {
      if (fellsFruitTree(choice) && !choice.confirmed) this.askToFell(choice.pieceId)
      else this.goClear(choice.pieceId, choice.action)
    } else if (choice.action === ACTION.travel || choice.action === ACTION.goHome)
      this.goThrough(doorOfTarget(p.map, choice.target))
    else if (choice.action === ACTION.growGarden) p.gardenGate(choice.pieceId)?.choose()
    else if (choice.action === ACTION.openGift) this.walkToUse(choice, () => p.mailbox()?.openNext())
    else if (choice.action === ACTION.readLetter) {
      this.walkToUse(choice, () => p.mailbox()?.readSingle())
    } else if (choice.action === ACTION.letters) this.walkToUse(choice, () => p.mailbox()?.showList())
    else if (choice.action === ACTION.chest) this.walkToUse(choice, () => p.sites.openChest())
    else if (choice.action === ACTION.growChest) this.walkToUse(choice, () => p.sites.growChest())
    else if (choice.action === ACTION.steal) p.theftErrands?.tell(this.plantLoot(cellOf(choice.tile.x, choice.tile.y)))
    else if (choice.action === ACTION.wishLuck)
      p.luckErrands?.tell(this.luckyPlant(cellOf(choice.tile.x, choice.tile.y)))
    else if (choice.action === ACTION.takeDishes) this.walkToUse(choice, () => p.oven()?.takeReady())
    else if (choice.action === ACTION.repairInfo) {
      const repair = RepairPieces.repairOfTarget(choice.target)
      const mill = p.monjolo()
      const oven = p.oven()
      const nursery = p.nursery()
      if (repair === REPAIR_ID.viveiro && nursery?.usable) this.walkToUse(choice, () => nursery.use())
      else if (repair === REPAIR_ID.forno && oven?.usable) {
        this.walkToUse(choice, () => oven.open())
      } else if (repair === REPAIR_ID.monjolo && mill?.usable && this.lastTapped) {
        const target = this.lastTapped
        this.walkToUse(choice, () => mill.use(target, p.bubbles, choice.cornQuality))
      } else if (repair) p.repairs()?.open(repair, choice.pieceId)
      else p.repairs()?.site?.chooseBuild(choice.pieceId)
    }
  }

  /**
   * A seed came out of the Bolsa (#150): the Bolsa closes, the seed is in the hand with its count on the chip,
   * and taps or drags work like the planting arc. The tree seed goes on grass, other seeds on plots.
   */
  holdSeed(seedId: string): void {
    const p = this.parts
    if (!p.plots || p.playBlocked()) return
    const unlockLevel = cropOfSeed(seedId)?.unlockLevel
    if (unlockLevel !== undefined && p.store.doc.progress.level < unlockLevel) {
      p.audio.play(SOUND.denied)
      p.toast.show(SHOP_TEXT.plantLocked(unlockLevel), seedId)
      return
    }
    p.bag.close()
    p.bubbles.close()
    p.workFlow.startGesture()
    p.walker.stopFollowing()
    const choice: ChosenAction = {
      target: BAG_TARGET,
      action: treeForSapling(seedId) || isTreeSeedId(seedId) ? ACTION.plantTree : ACTION.plant,
      tile: vec2(p.player.position.x, p.player.position.y),
      seedId,
    }
    this.lastAction = choice
    p.painter.hold(choice.action, choice.seedId)
    p.audio.play(SOUND.toolTaken)
    p.chip.show(this.toolLook(choice))
  }

  /** The decoration fence came out of the Bolsa: it stays in the hand, line after line, until put away. */
  holdFence(item: FenceItemId): void {
    const p = this.parts
    const laying = p.fence()?.laying
    if (!laying || p.playBlocked()) return
    p.bag.close()
    p.bubbles.close()
    p.painter.done()
    p.walker.stopFollowing()
    this.lastAction = undefined
    laying.hold(item)
    p.audio.play(SOUND.toolTaken)
    if (laying.look) p.chip.show(laying.look)
  }

  /** Whether the finger lays fence: it neither pans, nor opens bubbles, nor works the plots. */
  get laysFence(): boolean {
    return this.parts.fence()?.laying.isHolding ?? false
  }

  /** The rod comes out of the Bolsa, without starting a cast or a soil gesture. */
  makeRoomForRod(): void {
    const p = this.parts
    p.bag.close()
    p.bubbles.close()
    p.workFlow.startGesture()
    p.walker.stopFollowing()
    p.painter.done()
    this.lastAction = { target: BAG_TARGET, action: ACTION.fish, tile: vec2(p.player.position.x, p.player.position.y) }
  }

  /** The chip for the tool in hand changed under the farmer (water used, seeds left): show it again. */
  refreshToolChip(): void {
    const p = this.parts
    const fence = p.fence()?.laying.look
    if (fence) {
      if (p.chip.isShown) p.chip.show(fence)
      return
    }
    if (p.chip.isShown && this.lastAction) p.chip.show(this.toolLook(this.lastAction))
  }

  /** Recompute locked states on an already open plot seed picker when the player levels up (#636). */
  refreshOpenSeedArc(): void {
    const { bubbles, store } = this.parts
    if (!bubbles.isOpen) return
    const level = store.doc.progress.level
    for (const option of bubbles.shownOptions()) {
      if (option.action !== ACTION.plant || !option.seedId) continue
      const unlockLevel = cropOfSeed(option.seedId)?.unlockLevel ?? 1
      bubbles.setSeedLocked(option.seedId, level < unlockLevel)
    }
  }

  /** The tool goes away (its check, a tap where it can never work, or it ran out): the chip slides down with a sound. */
  putToolAway(): void {
    this.parts.interior?.coop.clear()
    const p = this.parts
    p.painter.done()
    p.fence()?.laying.drop()
    if (p.rod.isHeld) p.walker.cancelArrival()
    const tool = p.chip.putAway()
    p.area()?.hide()
    p.area()?.closeFan()
    p.costTag.hide()
    if (tool) p.feedback.emit('toolStowed', { iconId: tool.iconId, screenX: tool.x, screenY: tool.y })
  }

  /**
   * Each frame: seeds or a can that ran out put themselves away as if the player had (Lucas 2026-12-25), once the last of
   * the work is done and the server took it (a refused planting gives the seed back) and no finger is still painting.
   */
  putSpentAway(): void {
    const { painter, store, work, session, scene } = this.parts
    if (this.laysFence) {
      if (this.parts.fence()?.laying.isSpent && session.pendingCommands === 0) this.putToolAway()
      return
    }
    const { action, seedId } = painter
    if (!painter.isHolding || !isSpent({ action, seedId }, store.doc)) return
    if (scene.input.activePointer.isDown || session.pendingCommands > 0) return
    if (work.pending.some((job) => job.action === action)) return
    this.putToolAway()
  }

  private putToolDown(): void {
    this.parts.interior?.coop.clear()
    const p = this.parts
    p.fence()?.laying.drop()
    p.painter.done()
    p.area()?.hide()
    p.area()?.closeFan()
    p.chip.hide()
    p.costTag.hide()
  }

  private openNearest(): void {
    const p = this.parts
    const target = p.interactions.nearest(p.player.position)
    if (target) this.openBubbles(target, cellOf(target.tile.x, target.tile.y))
  }

  private openBubbles(target: Interactable, cell: Cell): void {
    // Keyboard proximity and pointer taps must use the same private-door action and outline.
    if (target.actions.includes(ACTION.enter) && this.parts.interior) return this.parts.interior.showDoor()
    const visible = { ...this.shownTarget(target, cell), farmer: target.farmer }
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
    this.parts.bubbles.show(selection, this.actionCounts(shown), this.actionExtras(shown))
    this.parts.audio.play(SOUND.bubbles)
    if (shown.target === GARDEN_SIGN_TARGET) this.parts.gardenGate(shown.pieceId)?.tapped()
  }

  /**
   * Filters a target's bubbles to what fits its cell (visitors walk, and take from a friend's ripe plot; plots only
   * offer actions that fit).
   */
  private shownTarget(tapped: Interactable, cell: Cell): Interactable {
    const chore = this.parts.choreTaps.offered(tapped)
    if (chore) return chore
    const target = this.settledTarget(this.bridgeTarget(tapped))
    if (this.parts.repairs()?.site?.buildCaption(target.pieceId)) return { ...target, actions: [ACTION.repairInfo] }
    const repair = RepairPieces.repairOfTarget(target.target)
    if (repair === REPAIR_ID.viveiro && this.parts.nursery()?.usable) return target
    if (repair === REPAIR_ID.monjolo && this.parts.monjolo()?.usable) return target
    const oven = this.parts.oven()
    if (repair === REPAIR_ID.forno && oven?.usable) {
      if (!oven.isReady) return target
      const actions = target.actions.flatMap((action) =>
        action === ACTION.repairInfo ? [ACTION.takeDishes, action] : [action],
      )
      return { ...target, actions }
    }
    if (repair === REPAIR_ID.casinha && this.canNameDog())
      return {
        ...target,
        actions: target.actions.flatMap((action) =>
          action === ACTION.repairInfo ? [ACTION.nameDog, ACTION.petDog] : [action],
        ),
      }
    // Other fully mended pieces no longer offer their repair information (#644).
    if (repair && repair !== 'bica' && !this.parts.repairs()?.cardOf(repair))
      return { ...target, actions: target.actions.filter((action) => action !== ACTION.repairInfo) }
    if (
      target.target === GARDEN_SIGN_TARGET &&
      this.parts.plots &&
      !this.parts.gardenGate(target.pieceId)?.growBubble()
    ) {
      // The garden is as big as it gets: the sign still offers moving the whole garden.
      return { ...target, actions: target.actions.filter((action) => action !== ACTION.growGarden) }
    }
    if (!this.parts.plots) return this.visitorTarget(target, cell)
    // A run on its own has no line to store with it.
    if (target.target === FENCE_TARGET && this.fenceLine(target) < 2)
      return { ...target, actions: target.actions.filter((action) => action !== ACTION.storeFenceLine) }
    // The Baú at its largest only opens (#409).
    if (target.actions.includes(ACTION.growChest) && !this.parts.chestGrowth()?.bubble())
      return { ...target, actions: target.actions.filter((action) => action !== ACTION.growChest) }
    const bench = this.parts.bench()
    if (bench && target.target === 'piece:' + WORKBENCH_FRAME)
      return {
        ...target,
        anchor: vec2(target.anchor.x, target.anchor.y - SITE.bubbleLift - (bench.countdown ? 14 : 0)),
        actions: [
          ...target.actions.filter((id) => id !== ACTION.move),
          bench.ready ? ACTION.takeMachine : ACTION.workbench,
          ACTION.move,
        ],
      }
    if (target.target === MAILBOX_TARGET) return this.mailboxTarget(target)
    return target.target === `zone:${ZONE_KIND.plot}` ? this.plotTarget(target, cell.u, cell.v) : target
  }

  private fenceLine({ pieceId }: Interactable): number {
    return pieceId === undefined ? 0 : (this.parts.fence()?.lineLength(pieceId) ?? 0)
  }

  private canNameDog(): boolean {
    return this.parts.session.canWork && !!this.parts.repairs()?.looksMended(REPAIR_ID.casinha)
  }

  /** A repair piece stays put until it is mended (the doghouse then moves with its dog), and while Tio works on it. */
  private settledTarget(target: Interactable): Interactable {
    const repair = RepairPieces.repairOfTarget(target.target)
    if (!repair || this.parts.repairs()?.looksMended(repair)) return target
    return { ...target, actions: target.actions.filter((action) => action !== ACTION.move) }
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

  /**
   * The bridge to the Rio da estrada (#275), by its drawing or its deck's cells: mended, all of it is the owner's way
   * over; broken, or on a friend's farm, all of it is a repair piece like the others.
   */
  private bridgeTarget(target: Interactable): Interactable {
    if (target.target !== BRIDGE_DOOR_TARGET && target.target !== BRIDGE_REPAIR_TARGET) return target
    return this.parts.plots && isRiverOpen(this.parts.store.doc)
      ? { ...target, target: BRIDGE_DOOR_TARGET, actions: [ACTION.walk, ACTION.travel] }
      : { ...target, target: BRIDGE_REPAIR_TARGET, actions: [ACTION.walk, ACTION.repairInfo] }
  }

  /** Only the owner sees what is waiting. One envelope, plus a separate gift when present. */
  private mailboxTarget(target: Interactable): Interactable {
    const mailbox = this.parts.mailbox()
    const single = mailbox?.unreadCount === 1
    return {
      ...target,
      onSelection: (selected) => mailbox?.setSelected(selected),
      actions: target.actions.filter((action) => {
        if (action === ACTION.openGift) return mailbox?.hasGift
        if (action === ACTION.readLetter) return single
        if (action === ACTION.letters) return !single
        return true
      }),
    }
  }

  /**
   * A visitor walks, fishes, takes the whole yield from a friend's eligible ripe plot: 'Pegar' (#191), and throws good
   * luck powder on a plant still growing (#359). Everything
   * else the owner would be offered stays, shown locked (#405, #439), so the rule is seen before any tap. Plots show
   * the one bubble their room state would give the owner, never the visitor's own doc.
   */
  private visitorTarget(target: Interactable, cell: Cell): Interactable {
    const p = this.parts
    if (target.target !== `zone:${ZONE_KIND.plot}`) return this.visitorPieceTarget(target)
    const plant = this.plantLoot(cell)
    if (p.theftErrands && plant.isReady()) return p.theftErrands.target(plant)
    const growing = this.luckyPlant(cell)
    if (p.luckErrands && growing.isReady()) return p.luckErrands.target(growing)
    const walk = target.actions.filter((action) => action === ACTION.walk)
    const shown = visitorPlotAction(this.roomPlots()?.get(`${cell.u},${cell.v}`))
    return { ...target, actions: shown ? [...walk, shown] : walk }
  }

  /**
   * A piece's owner bubbles on a visit; the mailbox only offers "Cartas", so a friend's unread letters stay unseen, and
   * the Baú only opening, so how far it grew does too.
   */
  private visitorPieceTarget(target: Interactable): Interactable {
    const hidden: readonly ActionId[] = [ACTION.readLetter, ACTION.openGift, ACTION.growChest]
    return {
      ...target,
      actions: target.actions.filter((action) => !hidden.includes(action)),
    }
  }

  /** The room's plots, as a visitor sees the friend's farm. */
  private roomPlots(): { get: (key: string) => PlotView | undefined } | undefined {
    if (this.parts.interior?.estufa) return this.parts.interior.estufa.visitor
    return (this.parts.room?.state as { plots?: { get: (key: string) => PlotView | undefined } } | undefined)?.plots
  }

  /** Whether the room says that a friend's good luck powder lies on this plot (#359), for the scripted checks. */
  isLucky(u: number, v: number): boolean {
    return this.roomPlots()?.get(`${u},${v}`)?.lucky ?? false
  }

  /** Walks up to the nearest side of the piece the bubbles opened on, then uses it. */
  private walkToUse({ pieceId, tile }: Pick<ChosenAction, 'pieceId' | 'tile'>, use: () => void): void {
    const piece = this.parts.map.pieces.find((candidate) => candidate.id === pieceId)
    this.parts.walkBeside(piece ?? { position: tile }, use)
  }

  /** What a tap on a plot picks out, in the garden or in the greenhouse. */
  private plotAt({ u, v }: Cell): Interactable {
    const scale = this.parts.interior?.estufa?.scale ?? 1
    const middle = vec2(u + 0.5, v + 0.5)
    const anchor = tileToWorld(middle.x * scale, middle.y * scale, vec2())
    anchor.y -= GROUND_BUBBLE_LIFT_PX
    const target = `zone:${ZONE_KIND.plot}`
    const actions = [ACTION.walk, ...(ACTIONS_BY_TARGET[target] ?? [])]
    return { target, anchor, tile: middle, actions, outline: { cell: vec2(u, v) } }
  }

  /** A friend's plant, which the visitor takes from the plot's edge. */
  private plantLoot(cell: Cell): Loot {
    const { u, v } = cell
    return { ...this.friendsPlant(cell, ACTION.steal), isReady: () => this.parts.thefts()?.canTake(u, v) ?? false }
  }

  /** A friend's plant that the visitor may throw good luck powder on, from the same place. */
  private luckyPlant(cell: Cell): LuckyPlant {
    const isReady = () => takesLuck(this.roomPlots()?.get(`${cell.u},${cell.v}`))
    return { ...this.friendsPlant(cell, ACTION.wishLuck), isReady }
  }

  private friendsPlant(cell: Cell, action: ActionId): Omit<LuckyPlant, 'isReady'> {
    const { interior, crops } = this.parts
    const { u, v } = cell
    const middle = vec2(u + 0.5, v + 0.5)
    const picture = () => (interior?.estufa ?? crops).imageOn(u, v)
    return {
      key: `plot:${u},${v}`,
      request: { u, v },
      place: { position: middle, reach: WORK_REACH_TILES, gap: WORK_STAND_TILES, isCell: true },
      picture,
      tapped: () => {
        const plot = this.plotAt(cell)
        const plant = picture()
        const outline = { ...plot.outline, images: plant ? [plant] : [] }
        return { ...plot, actions: [ACTION.walk, action], outline }
      },
    }
  }

  /** A plot's bubbles: the actions that fit its state, and the crop standing there outlined with the cell. */
  private plotTarget(target: Interactable, u: number, v: number): Interactable {
    const crop = this.parts.interior?.estufa ? this.parts.interior.estufa.imageOn(u, v) : this.parts.crops.imageOn(u, v)
    return {
      ...target,
      actions: this.parts.plots!.actionsAt(u, v, target.actions),
      outline: { ...target.outline, images: crop ? [crop] : [] },
    }
  }

  /**
   * Aumentar carries the next step's price (or the Nível it waits for) on a line under it, greyed when out of reach;
   * Pescar on water the Nível doesn't open yet is greyed with that Nível under it (#404); Regar is greyed while the can
   * is dry, as it could only come out of the Bolsa to go back.
   */
  private actionExtras(target: Interactable): ActionExtras {
    const extras: ActionExtras = machineActions(this.parts.store.doc, target.pieceId, this.parts.store.now())
    if (target.target === BRIDGE_DOOR_TARGET && target.actions.includes(ACTION.travel))
      extras[ACTION.travel] = { iconId: 'desbloqueio-ponte' }
    if (target.actions.includes(ACTION.workbench))
      extras[ACTION.workbench] = { caption: { text: this.parts.bench()?.countdown ? 'Em construção' : 'Construir' } }
    if (target.actions.includes(ACTION.takeMachine))
      extras[ACTION.takeMachine] = { caption: { text: 'Pegar' }, iconId: this.parts.store.doc.bench?.machine }
    if (target.actions.includes(ACTION.growGarden)) {
      const grow = this.parts.gardenGate(target.pieceId)?.growBubble()
      if (grow) extras[ACTION.growGarden] = grow
    }
    const { doc } = this.parts.store
    if (target.actions.includes(ACTION.plant) && onlySeed(doc.inventory)) {
      // One kind of seed leaves nothing to pick: Plantar is that seed already (Lucas 2026-12-25).
      const [seed] = seedBubbleOptions(doc.inventory, doc.progress.level)
      extras[ACTION.plant] = seed
    }
    if (target.actions.includes(ACTION.water) && isSpent({ action: ACTION.water }, doc))
      extras[ACTION.water] = { empty: true }
    // Cutting a planted fruit tree throws its time grown away, so it is asked twice (Lucas 2026-12-28).
    if (target.actions.some((action) => fellsFruitTree({ target: target.target, action })))
      extras[ACTION.chop] = { opensList: true }
    if (target.actions.includes(ACTION.growChest)) {
      const grow = this.parts.chestGrowth()?.bubble()
      if (grow) extras[ACTION.growChest] = grow
    }
    const lockedUntil = target.actions.includes(ACTION.fish) ? this.parts.fishing?.lockedUntil() : null
    if (lockedUntil) extras[ACTION.fish] = { caption: { text: FISHING_TEXT.lockedCaption(lockedUntil) }, empty: true }
    if (target.actions.includes(ACTION.nameDog) && doc.dogName)
      extras[ACTION.nameDog] = { caption: { text: doc.dogName, above: true } }
    const site = this.parts.repairs()?.site
    const build = site?.buildCaption(target.pieceId)
    if (build && site) extras[ACTION.repairInfo] = { caption: { text: build }, iconId: site.buildIcon }
    const repair = RepairPieces.repairOfTarget(target.target)
    if (repair) {
      const mill = this.parts.monjolo()
      const oven = this.parts.oven()
      const nursery = this.parts.nursery()
      const bubble =
        repair === REPAIR_ID.viveiro && nursery?.usable
          ? nursery.bubble()
          : repair === REPAIR_ID.monjolo && mill?.usable
            ? mill.bubble()
            : repair === REPAIR_ID.forno && oven?.usable
              ? oven.bubble()
              : this.parts.repairs()?.bubbleOf(repair, target.pieceId)
      if (bubble) extras[ACTION.repairInfo] = bubble
      if (repair === REPAIR_ID.forno && oven?.usable) extras[ACTION.takeDishes] = oven.takeBubble()
    }
    for (const action of target.actions) {
      if (this.lockedOnVisit(action)) extras[action] = { locked: true, iconId: LOCKED_ICON_ON_VISIT[action] }
    }
    return extras
  }

  /** On a friend's farm a visitor only walks, fishes and takes (#405, #439): every other bubble shows locked. */
  private lockedOnVisit(action: ActionId): boolean {
    return !this.parts.session.canWork && isLockedOnVisit(action)
  }

  /** The soft no to a locked bubble: it shook; a quieter denied sound, and the line once per visit. */
  private refuseOnVisit(action: ActionId): void {
    const p = this.parts
    p.audio.play(SOUND.denied, undefined, BUBBLE_LOCKED.deniedVolume)
    if (this.toldLocked) return
    this.toldLocked = true
    if (lockedLineIsFishing(action)) p.toast.show(WILD_TEXT.lockedOnVisit, ACTION_ICONS[ACTION.fish])
    else p.toast.show(WILD_TEXT.ownerOnly)
  }

  /** The numbers on the bubbles: letters waiting to be read, and seeds to plant (`plantCount`). */
  private actionCounts(target: Interactable): ActionCounts {
    if (target.actions.includes(ACTION.letters) && this.parts.session.canWork) {
      const unread = this.parts.mailbox()?.unreadCount ?? 0
      return unread > 1 ? { [ACTION.letters]: unread } : {}
    }
    if (target.actions.includes(ACTION.storeFenceLine)) {
      // The numbers tell the two apart: this one alone, or every one of its line.
      return { [ACTION.storeFence]: 1, [ACTION.storeFenceLine]: this.fenceLine(target) }
    }
    if (!target.actions.includes(ACTION.plant)) return {}
    return { [ACTION.plant]: plantCount(this.parts.store.doc.inventory) }
  }

  /** Painting actions, and planting once a seed is picked. "Plantar" itself opens the seed arc. */
  private isPaint(choice: ChosenAction): boolean {
    return PAINT_ACTIONS.has(choice.action) && (choice.action !== ACTION.plant || choice.seedId !== undefined)
  }

  /** The "Cortar" bubble turns into the one that says what is lost, for a second tap. */
  private askToFell(pieceId: number): void {
    const { bubbles, audio, chores } = this.parts
    if (chores.refuses(pieceId)) {
      bubbles.close()
      return
    }
    const index = bubbles.shownOptions().findIndex(({ action }) => action === ACTION.chop)
    if (index < 0) return
    bubbles.morph(index, FELL_FRUIT_TREE_BUBBLES, 'arc')
    audio.play(SOUND.bubbles)
  }

  /** "Roçar" or "Cortar": the farmer walks to the piece and clears it, after what he was told before. */
  private goClear(pieceId: number, action: WildAction): void {
    const p = this.parts
    p.walker.stopFollowing()
    p.chores.addWild(pieceId, action)
  }

  /**
   * The gate: the farmer walks into it, the room lets them through (server's call) and the next map opens: the village,
   * or for a visitor their own farm (#168).
   */
  private goThrough(door: MapDoor | undefined): void {
    const p = this.parts
    const room = p.room
    if (!door || !room) return
    const centre = doorCentre(door)
    p.horses.passDoor(door, () =>
      p.walkTo(centre.x, centre.y, () => {
        // The room judges where the farmer stands: report the stop before asking.
        p.session.reportPosition(p.player.position, p.player.facing, false)
        void requestTravel(room, door.name).then((mapId) => {
          if (!p.scene.scene.isActive()) return
          if (mapId) fadeToMap(p.scene, mapId)
          else p.audio.play(SOUND.denied)
        })
      }),
    )
  }

  /** The chip for the tool in hand: the can and its water, a seed and how many are left, or the hoe. */
  private toolLook(choice: ChosenAction): ToolLook {
    const doc = this.parts.store.doc
    if (choice.action === ACTION.fish) return rodLook(doc)
    if (choice.action === ACTION.water) {
      const max = WATERING_CAN_CHARGES[doc.tools.tiers.regador] ?? WATERING_CAN_CHARGES[0]!
      return {
        iconId: toolTierIcon('regador', doc.tools.tiers.regador),
        water: { left: doc.tools.canCharges, max },
        ...this.areaLook(choice),
      }
    }
    if (choice.seedId) {
      const count = countOf(doc.inventory, choice.seedId)
      return { iconId: choice.seedId, count }
    }
    const tool = AREA_TOOL_OF[choice.action]
    const iconId = tool ? toolTierIcon(tool, doc.tools.tiers[tool]) : ACTION_ICONS[choice.action]
    return { iconId, ...this.areaLook(choice) }
  }

  /** The hoe or the can from bronze shows its work area on the chip (#401). */
  private areaLook(choice: ChosenAction): Pick<ToolLook, 'area'> {
    if (!AREA_TOOL_OF[choice.action]) return {}
    const area = this.parts.area()?.slotShape(choice.action)
    return area ? { area } : {}
  }

  /** The planting arc: the seeds planted last, then the newest the bag holds, with counts and any level lock (#636). */
  private openSeedArc(): void {
    const p = this.parts
    const target = this.lastTapped
    if (!target) return
    const { doc } = p.store
    const seeds = seedBubbleOptions(doc.inventory, doc.progress.level, RECENT_SEEDS.lastFirst(doc))
    // The Plantar bubble is greyed out when the bag has none; this only catches the bag emptied while it was open.
    if (seeds.length === 0) {
      p.audio.play(SOUND.denied)
      return
    }
    this.seedPages = seedArcPages(seeds)
    this.seedPage = 0
    p.bubbles.showSeeds(target, this.seedPages[0]!)
    p.audio.play(SOUND.bubbles)
  }

  /** The arc turns to its next seeds, and from the last ones back to the first. */
  private turnSeedArc(): void {
    this.seedPage = (this.seedPage + 1) % this.seedPages.length
    this.parts.bubbles.turn(this.seedPages[this.seedPage]!)
  }
}
