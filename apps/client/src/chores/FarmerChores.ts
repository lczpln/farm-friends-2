import { FARM_REFUSAL, type FarmRefusal, type MineRefusal, type UsePlace, type Vec2 } from '@ff2/shared'
import { CHORE_PIN_FEEL, LONE_PLACE_ACTIONS } from '../constants/chores'
import { WORK_STAND_TILES, type ActionId } from '../constants/interaction'
import type { WildAction } from '../constants/wilds'
import type { GameFeedback } from '../state/GameFeedback'
import type { WorkJob } from '../work/WorkQueue'
import type { WalkPlace } from '../world/WorldWalker'
import {
  areSameNumbers,
  ChoreList,
  type Chore,
  type ChoreNumber,
  type ChoreWork,
  type ErrandChore,
  type WildChore,
} from './ChoreList'
import { pieceKey, type Errand } from './Errand'

const CELL_CENTRE = 0.5

/** Why a wild thing cannot be cleared. */
export type ClearingRefusal = FarmRefusal | MineRefusal

/** What clearing a wild thing would take now. */
export interface ClearingQuote {
  /** Why it cannot be cleared, by the rules the server judges each blow with. */
  refusal: ClearingRefusal | null
  /** The energy the blows it still needs cost. */
  energy: number
  /** Everyone's blows add up on it, so he gives it what he has, even when that is not enough to bring it down. */
  isShared?: boolean
}

/** Clears wild things one at a time (`farm/FarmClearing`, `mine/MineMining`, `forest/ForestWork`). */
export interface ChoreClearing {
  /** Walking to a thing or swinging at it. */
  readonly isBusy: boolean
  /** At the thing, swinging. */
  readonly isSwinging: boolean
  /** What a thing stands as now (a felled tree's stump is another thing); null when there is nothing to clear. */
  stageOf(pieceId: number): string | null
  /** Sends him to clear it; false when he stays where he is. */
  order(pieceId: number, action: WildAction): boolean
  stop(): void
  /** What a standing thing would take. */
  quote(pieceId: number): ClearingQuote
  /** Shows on the thing why it cannot be cleared. */
  refuse(pieceId: number, refusal: ClearingRefusal): void
}

/** Works the marked plots, those of one chore at a time (`work/WorkQueue`). */
export interface ChorePlots {
  /** At a plot, working it. */
  readonly isWorking: boolean
  /** The chore whose marks he works now. */
  turn: number | undefined
  takes(job: WorkJob): boolean
  add(job: WorkJob): boolean
  has(chore: number): boolean
  drop(chore: number): void
  clear(): void
}

/** Where nothing stands to be cleared (the village, the trail). */
export const NO_CLEARING: ChoreClearing = {
  isBusy: false,
  isSwinging: false,
  stageOf: () => null,
  order: () => false,
  stop: () => {},
  quote: () => ({ refusal: null, energy: 0 }),
  refuse: () => {},
}

/** Where there is no ground to work (the mine). */
export const NO_PLOTS: ChorePlots = {
  isWorking: false,
  turn: undefined,
  takes: () => false,
  add: () => false,
  has: () => false,
  drop: () => {},
  clear: () => {},
}

/** The numbers over the things that wait (`ChorePins`). */
export interface ChoreNumbers {
  show(numbers: readonly ChoreNumber[]): void
  /** One more does not fit: every number says no, and what was tapped with them. */
  refuse(tapped?: ChoreWork): void
}

/** His horse, on the maps one comes to (`horses/SceneHorses`): everything told here is done on foot (#888). */
export interface ChoreRide {
  /** On its back, or getting on or off. */
  readonly isRiding: boolean
  /** Riding up to a place, or getting off there. */
  readonly isComing: boolean
  /** Rides up to a place (tiles) and gets off beside it. */
  goTo(place: Vec2 | UsePlace, viewFollows: boolean): void
}

export interface FarmerChoresParts {
  clearing: ChoreClearing
  plots: ChorePlots
  numbers: ChoreNumbers
  feedback: Pick<GameFeedback, 'on'>
  /** Walks him to the nearest place beside something, then uses it; false when there is no way there. */
  walkBeside: (place: WalkPlace, use: () => void, viewFollows: boolean) => boolean
  /** Still on his way to use something. */
  isOnErrand: () => boolean
  /** Tiles left of the way he is walking, 0 when he stands. */
  walkLeft: () => number
  /** He gets up from where he sits, stops, and forgets what waited for the end of his walk. */
  halt: () => void
  /** His energy now. */
  energy: () => number
  /** What the marked plots not worked yet will take of it. */
  markedEnergy: () => number
  ride?: ChoreRide | undefined
  /** Where a thing to clear stands (tiles), for who rides up to it. */
  placeOf?: (pieceId: number) => Vec2 | undefined
}

/**
 * The one owner of what the farmer does on the ground (Lucas 2026-12-25): clearing, plot work and
 * the well each used to pull him their own way, and a new order threw the last one away. Now everything he is told
 * waits its turn here, in the order it was told, and each thing done hands over to the next. Only the client knows of
 * it: the server judges each blow and each plot as it lands.
 */
export class FarmerChores {
  private readonly list = new ChoreList()
  /** What was said since the last frame: a full Bolsa is told once for all he passes over then, not once for each. */
  private readonly told = new Set<ClearingRefusal>()
  private shown: readonly ChoreNumber[] = []
  /** What he rides up to now. */
  private rideTo: Chore | undefined

  constructor(private readonly parts: FarmerChoresParts) {
    const { feedback } = parts
    feedback.on('bagFull', () => this.told.add(FARM_REFUSAL.bagFull))
    feedback.on('noEnergy', () => this.told.add(FARM_REFUSAL.noEnergy))
  }

  get isBusy(): boolean {
    return this.list.current !== undefined
  }

  /** Whether one more plot fits: with the plots he was told last, or as a chore of its own. */
  takesPlot(action: ActionId): boolean {
    return this.plotsToJoin(action) !== undefined || !this.list.isFull
  }

  /** What he was told to do, in order (the first is the one he is on). */
  get all(): readonly Chore[] {
    return this.list.all
  }

  find(id: number | undefined): Chore | undefined {
    return this.list.find(id)
  }

  onPiece(pieceId: number | undefined): Chore | undefined {
    return pieceId === undefined ? undefined : this.list.on(pieceKey(pieceId))
  }

  /** The chore an errand is, once he was told to run it (`Errand.key`). */
  onErrand(key: string): Chore | undefined {
    return this.list.on(key)
  }

  /**
   * A tree, stump, rock, weeds or a find: he goes at once when he has nothing to do, else it waits its turn. What the
   * rules refuse, or what is left of his energy cannot pay to the end, never gets a number: it says why at once.
   */
  addWild(pieceId: number, action: WildAction): boolean {
    const { clearing } = this.parts
    const stage = clearing.stageOf(pieceId)
    if (stage === null || this.onPiece(pieceId)) return false
    const work: WildChore = { kind: 'wild', pieceId, action, stage }
    if (!this.hasRoom(work)) return false
    const refusal = this.isBusy ? this.refusalOf(pieceId) : null
    if (refusal) {
      clearing.refuse(pieceId, refusal)
      return false
    }
    return this.add(work)
  }

  /** Says on a thing why it cannot be cleared now, before the player is asked whether they are sure. */
  refuses(pieceId: number): boolean {
    const { clearing } = this.parts
    const refusal = this.isBusy ? this.refusalOf(pieceId) : clearing.quote(pieceId).refusal
    if (refusal) clearing.refuse(pieceId, refusal)
    return refusal !== null
  }

  /**
   * A plot marked for work: one more of the plots he was told last, or a chore of its own when something came after. A
   * tree's place always is one: far from the last, it would wait there with no number (critic).
   */
  addPlot(job: WorkJob): boolean {
    const { plots } = this.parts
    if (!plots.takes(job)) return false
    const { u, v, action } = job
    const chore =
      this.plotsToJoin(action) ??
      this.list.add({ kind: 'plots', cell: { u, v }, isLone: LONE_PLACE_ACTIONS.has(action) })
    if (!chore) return false
    plots.add({ ...job, chore: chore.id })
    this.goOn()
    return true
  }

  /** Something to go to and use once: the well, a friend's ripe plant. */
  addErrand(errand: Errand): boolean {
    return !this.list.on(errand.key) && this.add({ kind: 'errand', errand })
  }

  /** How many errands of one kind he was told and has not finished. */
  errandsOf(action: ActionId): number {
    return this.list.all.filter(({ work }) => work.kind === 'errand' && work.errand.action === action).length
  }

  /** Whether his energy pays for more work on top of everything he was told already. */
  canPay(energy: number): boolean {
    const { clearing, markedEnergy } = this.parts
    const wild = this.list.all.reduce(
      (sum, { work }) => sum + (work.kind === 'wild' && this.stands(work) ? clearing.quote(work.pieceId).energy : 0),
      0,
    )
    return wild + markedEnergy() + energy <= this.parts.energy()
  }

  /** Takes one out; when he was on it he goes on to the next. */
  drop(id: number): void {
    const chore = this.list.find(id)
    if (!chore) return
    const { clearing, plots, halt } = this.parts
    if (this.isGoingOn(chore)) {
      // The rest waits for it to be really over.
      chore.work.errand.letGo?.()
      return
    }
    if (chore.work.kind === 'plots') plots.drop(id)
    if (chore === this.rideTo) halt()
    else if (chore.work.kind !== 'plots' && chore.started) {
      clearing.stop()
      halt()
    }
    this.list.remove(chore)
    this.goOn()
  }

  /** He drops everything (a walk, a door, the keyboard, the server putting him back). */
  clear(): void {
    if (!this.isBusy) return
    const { clearing, plots, halt } = this.parts
    plots.clear()
    clearing.stop()
    halt()
    this.rideTo = undefined
    this.list.clear()
    this.showNumbers()
  }

  /** One more does not fit: the numbers say so, with what was tapped. */
  sayFull(tapped?: ChoreWork): void {
    this.parts.numbers.refuse(tapped)
  }

  /** Each frame, once his work moved on: what is over hands over to the next, so he never stands idle between two. */
  update(): void {
    const chore = this.list.current
    if (chore && !chore.reached && this.isThere(chore)) {
      chore.reached = true
      this.showNumbers()
    }
    if ((chore && this.isOver(chore)) || this.gone.length > 0 || this.hasRiddenUp) this.goOn()
    this.told.clear()
  }

  private add(work: WildChore | ErrandChore): boolean {
    if (!this.hasRoom(work)) return false
    this.list.add(work)
    this.goOn()
    return true
  }

  /** The plots he was told last, when one more for this work belongs with them. */
  private plotsToJoin(action: ActionId): Chore | undefined {
    const { last } = this.list
    if (last?.work.kind !== 'plots' || last.work.isLone || LONE_PLACE_ACTIONS.has(action)) return undefined
    return last
  }

  private hasRoom(work: ChoreWork): boolean {
    if (this.list.isFull) this.sayFull(work)
    return !this.list.isFull
  }

  private refusalOf(pieceId: number): ClearingRefusal | null {
    const { refusal, energy, isShared } = this.parts.clearing.quote(pieceId)
    return refusal ?? (isShared || this.canPay(energy) ? null : FARM_REFUSAL.noEnergy)
  }

  /** Sets off to the first thing that is not over yet, passing over what cannot be done any more. */
  private goOn(): void {
    for (const chore of this.gone) this.list.remove(chore)
    for (let chore = this.list.current; chore; chore = this.list.current) {
      if (!chore.started && this.ridesUpTo(chore)) break
      if (!chore.started) this.begin(chore)
      if (!this.isOver(chore)) break
      this.list.remove(chore)
    }
    if (!this.isBusy) this.rideTo = undefined
    this.showNumbers()
  }

  /** He is off his horse by what he rode up to, or stopped on the way there. */
  private get hasRiddenUp(): boolean {
    return this.rideTo !== undefined && !this.parts.ride?.isComing
  }

  /** A rider first gets off beside the next thing; false once he is on foot. */
  private ridesUpTo(chore: Chore): boolean {
    const { ride, halt } = this.parts
    const place = ride?.isRiding && this.placeOf(chore.work)
    if (!ride || !place) {
      this.rideTo = undefined
      return false
    }
    if (chore === this.rideTo && ride.isComing) return true
    this.rideTo = chore
    halt()
    ride.goTo(place, this.leadsView(chore))
    return true
  }

  private placeOf(work: ChoreWork): Vec2 | UsePlace | undefined {
    if (work.kind === 'errand') return work.errand.place
    if (work.kind === 'wild') return this.parts.placeOf?.(work.pieceId)
    const { u, v } = work.cell
    return { x: u + CELL_CENTRE, y: v + CELL_CENTRE }
  }

  /** The view goes along to an errand; told while he worked, the player is looking where they tap and it stays there. */
  private leadsView({ work, atOnce }: Chore): boolean {
    return work.kind === 'errand' && atOnce && !work.errand.leavesView
  }

  private begin(chore: Chore): void {
    const { clearing, plots, walkBeside, halt } = this.parts
    const { work } = chore
    chore.started = true
    halt()
    if (work.kind === 'plots') {
      plots.turn = chore.id
      return
    }
    if (work.kind === 'errand') {
      const { errand } = work
      walkBeside(errand.place, () => errand.use(), this.leadsView(chore))
      return
    }
    const { refusal } = clearing.quote(work.pieceId)
    // To the first thing he goes whatever comes of it, but never for a full Bolsa: he would walk for nothing (#410).
    if (!refusal || (chore.atOnce && refusal !== FARM_REFUSAL.bagFull)) clearing.order(work.pieceId, work.action)
    // A full Bolsa was only just said by the thing passed over before this one, or by the work that stopped for it.
    else if (!this.told.has(refusal)) clearing.refuse(work.pieceId, refusal)
  }

  /** What waits and is not there any more: somebody else on the map cleared it, or a new day in the mine moved it. */
  private get gone(): Chore[] {
    return this.list.all.filter(({ work, started }) => !started && !this.stands(work))
  }

  /** Whether a thing still is what he was told to go to (a tree somebody felled is a stump). */
  private stands(work: ChoreWork): boolean {
    if (work.kind === 'wild') return this.parts.clearing.stageOf(work.pieceId) === work.stage
    return work.kind === 'plots' || (work.errand.stands?.() ?? true)
  }

  /** At an errand that takes its time. */
  private isGoingOn(chore: Chore): chore is Chore & { work: ErrandChore } {
    return chore.started && chore.work.kind === 'errand' && (chore.work.errand.isGoingOn?.() ?? false)
  }

  /** At his work, or so near that the number would hide his face as he gets there. */
  private isThere(chore: Chore): boolean {
    const { clearing, plots, walkLeft } = this.parts
    const { work } = chore
    if (this.isGoingOn(chore)) return true
    if (work.kind === 'wild' && clearing.isSwinging) return true
    if (work.kind === 'plots' && plots.isWorking) return true
    const wholeWay = walkLeft()
    // The way to a plot ends in its middle, but he works it from its edge.
    const left = work.kind === 'plots' ? wholeWay - WORK_STAND_TILES : wholeWay
    return wholeWay > 0 && left <= CHORE_PIN_FEEL.foldsAheadTiles
  }

  private isOver(chore: Chore): boolean {
    const { clearing, plots, isOnErrand } = this.parts
    if (!chore.started) return false
    if (chore.work.kind === 'wild') return !clearing.isBusy
    if (chore.work.kind === 'plots') return !plots.has(chore.id)
    // An errand is over once it is run, or when something else called it off on the way.
    return !isOnErrand() && !this.isGoingOn(chore)
  }

  /** Only news moves the numbers: one that leans off a theft's bar would else stand up into the mask as the bar ends. */
  private showNumbers(): void {
    const numbers = this.list.numbers()
    if (areSameNumbers(numbers, this.shown)) return
    this.shown = numbers
    this.parts.numbers.show(numbers)
  }
}
