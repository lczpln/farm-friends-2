import { FOOTPRINT_HALF_SIZE_TILES, guardDogBy, REPAIR_ID, vec2 } from '@ff2/shared'
import { SOUND } from '../../constants/audio'
import { ACTION, type ActionId } from '../../constants/interaction'
import type { ChosenAction, Interactable } from '../../interaction/Interactable'
import { DURATION_ICON } from '../../ui/duration'
import { RepairPieces } from '../RepairPieces'
import { treeLoot } from '../treeLoot'
import { canNameDog } from './BubbleOffer'
import type { FarmTouchParts } from './FarmTouchParts'
import type { HeldTool } from './HeldTool'
import type { PlotTouch } from './PlotTouch'
import { cellOf } from './PlotTouch'
import type { SeedArc } from './SeedArc'
import { FELL_FRUIT_TREE_BUBBLES, fellsFruitTree } from './fruitTree'
import { isPaint } from './isPaint'

/** What a chosen bubble does with the farm's own things. */
export class FarmChoices {
  constructor(
    private readonly parts: FarmTouchParts,
    private readonly held: HeldTool,
    private readonly seeds: SeedArc,
    private readonly plots: PlotTouch,
    private readonly walkToUse: (thing: Pick<ChosenAction, 'pieceId' | 'tile'>, use: () => void) => void,
    /** What the bubbles are open on. */
    private readonly tapped: () => Interactable | undefined,
  ) {}

  /**
   * A choice with a sound or a tool of its own: what stands in a building, a tool to paint with, a decoration, the fence,
   * the bed, a door, the dog. False when it is a choice as on any map.
   */
  chooseOwn(choice: ChosenAction): boolean {
    const p = this.parts
    const { interior } = p
    if (interior?.processors.choose(choice) || interior?.coop.choose(choice) || interior?.stove.choose(choice)) {
      this.held.lastAction = undefined
      return true
    }
    this.held.lastAction = choice
    if (isPaint(choice)) {
      // A tap on a paint bubble: its cell is marked and the tool comes out of the Bolsa into the hand until put away.
      p.painter.release()
      p.audio.play(p.painter.isHolding ? SOUND.toolTaken : SOUND.tap)
      if (p.painter.isHolding) p.chip.show(this.held.toolLook(choice))
      return true
    }
    this.held.putToolDown()
    const { action, pieceId, tile } = choice
    if (action === ACTION.sleep || action === ACTION.wake) p.interior?.rest(action === ACTION.sleep)
    else if (action === ACTION.enter || action === ACTION.knock) {
      // Standing at the door already he goes through with no walk, which would have dropped what he was told.
      p.chores.clear()
      p.horses.onFoot(tile, () => p.interior?.walkThrough())
    } else if (action === ACTION.petDog || action === ACTION.nameDog) this.goToDog(choice)
    else if (pieceId === undefined) return false
    else if (action === ACTION.decorate) p.horses.onFoot(tile, () => p.decorate(pieceId))
    else if (action === ACTION.storeDecoration) p.storeDecoration(pieceId)
    else if (action === ACTION.storeFence || action === ACTION.storeFenceLine)
      p.fence()?.store(pieceId, action === ACTION.storeFenceLine)
    else if (action === ACTION.move) p.move(pieceId)
    else return false
    return true
  }

  private goToDog({ action, pieceId }: ChosenAction): void {
    const p = this.parts
    if (!canNameDog(this.parts)) return
    const piece = p.map.pieces.find((candidate) => candidate.id === pieceId)
    const dog = piece && guardDogBy(p.store.doc, piece)
    if (!dog) return
    const { position } = dog
    const use = action === ACTION.nameDog ? p.nameDog : () => p.thefts()?.petDog(p.player)
    // Face the dog's muzzle from the side, leaving him visible. A moved house may have that spot blocked.
    const spot = vec2(position.x + 0.75, position.y)
    const isFree = !p.map.collision.isSquareBlocked(spot.x, spot.y, FOOTPRINT_HALF_SIZE_TILES)
    const beside = { position, gap: 0.8, reach: 1.25 }
    p.horses.onFoot(beside, () => {
      if (isFree && p.walkBeside({ position, spot }, use)) return
      if (!p.walkBeside(beside, use)) p.audio.play(SOUND.denied)
    })
  }

  /** What a chosen bubble does with the farm's things, each dropping what he was told only as he sets off. */
  chooseFirst(choice: ChosenAction): boolean {
    const p = this.parts
    const { action, pieceId, tile } = choice
    if (fellsFruitTree(choice) && !choice.confirmed && pieceId !== undefined) {
      this.askToFell(pieceId)
      return true
    }
    const use = this.useOf(choice)
    if (use) this.walkToUse(choice, use)
    else if (action === ACTION.workbench) this.lookAtBench(choice)
    else if (action === ACTION.plant) this.seeds.open(this.tapped())
    else if (action === ACTION.moreSeeds) this.seeds.turn()
    else if (action === ACTION.drawWater) p.sites.goToWell()
    else if (action === ACTION.growGarden) p.gardenGate(pieceId)?.choose()
    else if (action === ACTION.steal)
      p.theftErrands?.tell(treeLoot(p, pieceId) ?? this.plots.plantLoot(cellOf(tile.x, tile.y)))
    else if (action === ACTION.wishLuck) p.luckErrands?.tell(this.plots.luckyPlant(cellOf(tile.x, tile.y)))
    else if (action === ACTION.repairInfo) this.lookAtRepair(choice)
    else return false
    return true
  }

  /** What he does beside the thing he walks up to. */
  private useOf({ action }: ChosenAction): (() => void) | undefined {
    const p = this.parts
    const uses: Partial<Record<ActionId, () => void>> = {
      [ACTION.takeMachine]: () => p.bench()?.collect(),
      [ACTION.ship]: () => p.sites.openShippingBox(),
      [ACTION.crateBuy]: () => p.sites.openSeedCrate(),
      [ACTION.openGift]: () => p.mailbox()?.openNext(),
      [ACTION.readLetter]: () => p.mailbox()?.readSingle(),
      [ACTION.letters]: () => p.mailbox()?.showList(),
      [ACTION.chest]: () => p.sites.openChest(),
      [ACTION.growChest]: () => p.sites.growChest(),
      [ACTION.takeDishes]: () => p.oven()?.takeReady(),
    }
    return uses[action]
  }

  private lookAtBench(choice: ChosenAction): void {
    const p = this.parts
    const bench = p.bench()
    const target = this.tapped()
    if (!bench || !target) return
    if (choice.machine) bench.inspect(choice.machine)
    else if (bench.countdown) p.toast.show(bench.countdown, DURATION_ICON)
    else this.walkToUse(choice, () => bench.showRecipes(target, p.bubbles))
  }

  private lookAtRepair(choice: ChosenAction): void {
    const p = this.parts
    const repair = RepairPieces.repairOfTarget(choice.target)
    const mill = p.monjolo()
    const oven = p.oven()
    const nursery = p.nursery()
    const target = this.tapped()
    if (repair === REPAIR_ID.viveiro && nursery?.usable) this.walkToUse(choice, () => nursery.use())
    else if (repair === REPAIR_ID.forno && oven?.usable) this.walkToUse(choice, () => oven.open())
    else if (repair === REPAIR_ID.monjolo && mill?.usable && target)
      this.walkToUse(choice, () => mill.use(target, p.bubbles, choice.cornQuality))
    else if (repair) p.repairs()?.open(repair, choice.pieceId)
    else p.repairs()?.site?.chooseBuild(choice.pieceId)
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
}
