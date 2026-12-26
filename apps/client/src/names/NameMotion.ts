import { NAME_RANK, NAME_SMALL_MOVE, NAME_SPOTS, NAME_TIMES } from '../constants/nameTags'
import { faceOf, touches, wholeBodyOf, type Box, type NameBody } from './nameBox'
import { chipAt, layOutNames, NO_NAMES, stringAt, type NamedBody, type NameLayout, type NameSpot } from './nameLayout'

/** Another player on the map and their chip. */
export interface NamePerson extends NameBody {
  readonly width: number
  readonly height: number
  readonly speaking: boolean
  readonly tapped: boolean
  /** Their name is off for now (still arriving, a crowd round one rock): names keep off them all the same. */
  readonly silent: boolean
}

export interface NameFrame {
  readonly now: number
  /** World px in one art px of the screen. */
  readonly scale: number
  readonly people: readonly NamePerson[]
  /** Who else stands there without one of these names: the local player, villagers. */
  readonly bystanders: readonly NameBody[]
  readonly obstacles: readonly Box[]
  /** Names nearest to here go first (the local player, world px). */
  readonly from: { readonly x: number; readonly y: number }
  /** Names never slide, they fade from place to place. */
  readonly still: boolean
}

/** A name to draw now. */
export interface ShownName {
  readonly id: string
  readonly chip: Box
  readonly string: Box | undefined
  readonly under: boolean
  readonly alpha: number
}

const PLAIN_SPOT: NameSpot = { under: false, side: 0, lift: 0 }
/** A chip fainter than this may jump to its new place unseen. */
const UNSEEN = 0.05
/** A chip fainter than this has only begun to come in: it may go again at once. */
const JUST_IN = 0.4
/** An obstacle that moved less than this (world px) has not moved. */
const OBSTACLE_STEP = 6
/** The longest step taken at once, after a pause of the page (ms). */
const LONGEST_STEP_MS = 100

interface NameState {
  /** Where the chip is drawn, on its way to `wanted`. */
  at: NameSpot
  wanted: NameSpot
  on: boolean
  alpha: number
  /** 1, or less while somebody passes behind the chip. */
  veil: number
  /** Fading out here to come in at `wanted`: the way there crosses another name. */
  hops: boolean
  readonly bornAt: number
  roomSince: number | undefined
  /** Since when a place nearer the owner has been free. */
  nearerSince: number | undefined
  passedAt: number
}

/** The names on a map over time: who gets one, where it goes and how it gets there (NAME_TIMES). */
export class NameMotion {
  private readonly states = new Map<string, NameState>()
  /** When each person last moved; who was already standing when first seen counts as standing. */
  private readonly movedAt = new Map<string, number>()
  private layout: NameLayout = NO_NAMES
  private layoutKey = ''
  private lookedAt = -Infinity
  private obstaclesSeen = 0
  /** Who had their place looked for the last time. */
  private lookedFor: ReadonlySet<string> = new Set()
  private last: number | undefined

  update(frame: NameFrame): ShownName[] {
    const { now, people, bystanders, scale } = frame
    const stepMs = Math.min(LONGEST_STEP_MS, now - (this.last ?? now))
    this.last = now
    const everybody = [...people, ...bystanders]
    this.noteMoves(everybody, now)
    const walkers = everybody.filter((body) => this.isWalking(body, now))
    const line = people.filter((person) => !person.silent).sort((a, b) => this.rank(a, frame) - this.rank(b, frame))
    this.lookAgain(frame, everybody, line)

    const spots = new Map(this.layout.spots)
    for (const [id, spot] of this.walkersSpots(frame, line, everybody)) spots.set(id, spot)
    const before = this.shown(people, scale)
    for (const person of people) {
      this.move(person, person.silent ? undefined : spots.get(person.id), before, frame, stepMs)
    }
    const after = this.shown(people, scale)
    for (const person of people) this.veil(person, walkers, after, frame, stepMs)
    return this.shown(people, scale)
  }

  private noteMoves(everybody: readonly NameBody[], now: number): void {
    const present = new Set<string>()
    for (const { id, moving } of everybody) {
      present.add(id)
      if (moving) this.movedAt.set(id, now)
      else if (!this.movedAt.has(id)) this.movedAt.set(id, -Infinity)
    }
    for (const id of this.movedAt.keys()) if (!present.has(id)) this.movedAt.delete(id)
    for (const id of this.states.keys()) if (!present.has(id)) this.states.delete(id)
  }

  private isWalking(body: NameBody, now: number): boolean {
    return now - (this.movedAt.get(body.id) ?? -Infinity) < NAME_TIMES.settlesAfter
  }

  /** Who was tapped, who speaks, then the nearest. */
  private rank(person: NamePerson, { from, scale }: NameFrame): number {
    // The ground is drawn half as tall as it is wide.
    const distance = Math.hypot(person.x - from.x, (person.y - from.y) * 2) / scale
    return distance + (person.tapped ? NAME_RANK.tapped : 0) + (person.speaking ? NAME_RANK.speaking : 0)
  }

  /** Works the standing names' places out again when something they depend on changed. */
  private lookAgain(frame: NameFrame, everybody: readonly NameBody[], line: readonly NamePerson[]): void {
    const { now, scale, obstacles } = frame
    const standing = line.filter((person) => !this.isWalking(person, now))
    // Who just stopped gets a place at once, or their name would blink between the walk and the next look.
    // What has just come up (a rod being raised) is kept off at once too.
    const isNew = standing.some((person) => !this.lookedFor.has(person.id)) || obstacles.length > this.obstaclesSeen
    this.obstaclesSeen = obstacles.length
    if (!isNew && now - this.lookedAt < NAME_TIMES.looksAgainEvery) return
    this.lookedAt = now
    this.lookedFor = new Set(standing.map((person) => person.id))
    const bodies = everybody.filter((body) => !this.isWalking(body, now))
    const names = standing.map(asNamed)
    const key = [
      scale.toFixed(3),
      ...bodies.map((body) => `${body.id} ${Math.round(body.x)} ${Math.round(body.y)} ${Math.round(body.head)}`),
      ...obstacles.map((box) => [box.left, box.top, box.right].map(roughly).join(' ')),
      ...names.map(keyOf).sort(),
    ].join('|')
    if (key === this.layoutKey) return
    this.layoutKey = key
    this.layout = layOutNames({ names, bodies, obstacles, scale }, this.layout)
  }

  /** Who walks has their name right over their head or none at all: it never makes a standing name move. */
  private walkersSpots(
    { now, scale, obstacles }: NameFrame,
    line: readonly NamePerson[],
    everybody: readonly NameBody[],
  ): Map<string, NameSpot> {
    const spots = new Map<string, NameSpot>()
    const taken: Box[] = [...obstacles]
    for (const person of line) {
      const spot = this.layout.spots.get(person.id)
      if (!spot || this.isWalking(person, now)) continue
      const string = stringAt(asNamed(person), spot, scale)
      taken.push(chipAt(asNamed(person), spot, scale), ...(string ? [string] : []))
    }
    for (const person of line) {
      if (!this.isWalking(person, now)) continue
      const chip = chipAt(asNamed(person), PLAIN_SPOT, scale)
      // They are on their way: a name that waited for the touch would still be fading over the other one.
      const ahead = grown({ ...chip, bottom: person.y - person.head }, NAME_SPOTS.walksAhead * scale)
      const inTheWay =
        taken.some((box) => touches(ahead, box)) ||
        everybody.some((body) => body.id !== person.id && touches(chip, faceOf(body)))
      if (inTheWay && !mustShow(person)) continue
      spots.set(person.id, PLAIN_SPOT)
      taken.push(chip)
    }
    return spots
  }

  private move(
    person: NamePerson,
    offered: NameSpot | undefined,
    before: readonly ShownName[],
    { now, scale, obstacles, still }: NameFrame,
    stepMs: number,
  ): void {
    const state = this.stateOf(person.id, now)
    state.roomSince = offered ? (state.roomSince ?? now) : undefined
    const spot = offered && (state.on || this.mayComeBack(person, state, now)) ? offered : undefined
    state.on = spot !== undefined
    if (spot) {
      const others = before.filter((name) => name.id !== person.id)
      const chip = chipAt(asNamed(person), state.at, scale)
      const inTheWay = [...others.map((name) => name.chip), ...obstacles].some((box) => touches(chip, box))
      if (state.alpha < UNSEEN) {
        state.at = state.wanted = spot
        state.hops = false
      } else if (inTheWay || this.isWorthMoving(state, spot, now)) {
        state.wanted = spot
        state.nearerSince = undefined
      }
      const far = distanceOf(state.at, state.wanted) > NAME_SMALL_MOVE * scale
      if (
        state.at.under !== state.wanted.under ||
        (far && (still || inTheWay || crosses(person, state, others, scale)))
      )
        state.hops = true
    }
    if (!state.hops) state.at = slide(state.at, state.wanted, stepMs)
    if (state.on && state.alpha === 0 && this.waitsForRoom(person, state, before, scale)) return
    const isCovering = !state.on && obstacles.some((box) => touches(chipAt(asNamed(person), state.at, scale), box))
    const fade = state.hops ? NAME_TIMES.hopFade : isCovering ? NAME_TIMES.passingFade : NAME_TIMES.fade
    state.alpha = clampShare(state.alpha + (state.on && !state.hops ? stepMs : -stepMs) / fade)
  }

  /** Whether a name about to come in must let another slide out of its place first. */
  private waitsForRoom(person: NamePerson, state: NameState, before: readonly ShownName[], scale: number): boolean {
    const chip = chipAt(asNamed(person), state.at, scale)
    return before.some(({ id, chip: other }) => id !== person.id && this.states.get(id)!.on && touches(chip, other))
  }

  /** A name on its way back waits until there has been room for a while: no blinking as people go by. */
  private mayComeBack(person: NamePerson, state: NameState, now: number): boolean {
    return (
      mustShow(person) ||
      now - state.bornAt < NAME_TIMES.comesBackAfter ||
      now - (state.roomSince ?? now) >= NAME_TIMES.comesBackAfter
    )
  }

  /** Up or aside at once; down to a nearer place only once it has been free for a while. */
  private isWorthMoving(state: NameState, spot: NameSpot, now: number): boolean {
    const nearer = spot.under === state.wanted.under && spot.lift < state.wanted.lift - 1
    if (!nearer) return true
    state.nearerSince ??= now
    return now - state.nearerSince > NAME_TIMES.comesDownAfter
  }

  /** A standing name goes while somebody passes behind it, and for the name of a walker who must show. */
  private veil(
    person: NamePerson,
    walkers: readonly NameBody[],
    names: readonly ShownName[],
    { now, scale }: NameFrame,
    stepMs: number,
  ): void {
    const state = this.stateOf(person.id, now)
    // Once it has gone it waits until they are well past: they may be about to stop right there.
    const room = state.veil < 1 ? NAME_SPOTS.wellPast * scale : 0
    const chip = grown(chipAt(asNamed(person), state.at, scale), room)
    const passes = (walker: NameBody) =>
      walker.id !== person.id &&
      (touches(chip, state.at.under ? wholeBodyOf(walker) : faceOf(walker)) ||
        names.some((name) => name.id === walker.id && touches(chip, name.chip)))
    if (!mustShow(person) && !this.isWalking(person, now) && walkers.some(passes)) state.passedAt = now
    const passed = now - state.passedAt < NAME_TIMES.backAfterPassing
    // A name that has just come to a place somebody is passing waits unseen: it would flash and go.
    if (passed && state.alpha < JUST_IN) state.veil = 0
    state.veil = clampShare(state.veil + (passed ? -stepMs : stepMs) / NAME_TIMES.passingFade)
  }

  private shown(people: readonly NamePerson[], scale: number): ShownName[] {
    return people.flatMap((person) => {
      const state = this.states.get(person.id)
      if (!state || state.alpha <= 0) return []
      const named = asNamed(person)
      return {
        id: person.id,
        chip: chipAt(named, state.at, scale),
        string: stringAt(named, state.at, scale),
        under: state.at.under,
        alpha: state.alpha * state.veil,
      }
    })
  }

  private stateOf(id: string, now: number): NameState {
    let state = this.states.get(id)
    if (!state) {
      state = {
        at: PLAIN_SPOT,
        wanted: PLAIN_SPOT,
        on: false,
        alpha: 0,
        veil: 1,
        hops: false,
        bornAt: now,
        roomSince: undefined,
        nearerSince: undefined,
        passedAt: -Infinity,
      }
      this.states.set(id, state)
    }
    return state
  }
}

/** A plaque that bobs by a pixel or two is still in the same place. */
const roughly = (at: number): number => Math.round(at / OBSTACLE_STEP)

const mustShow = (person: NamePerson): boolean => person.speaking || person.tapped

const asNamed = (person: NamePerson): NamedBody => ({ ...person, mustShow: mustShow(person) })

const keyOf = (name: NamedBody): string => `${name.id} ${Math.round(name.width)} ${name.mustShow}`

const clampShare = (share: number): number => Math.max(0, Math.min(1, share))

const grown = (box: Box, by: number): Box => ({
  left: box.left - by,
  right: box.right + by,
  top: box.top - by,
  bottom: box.bottom + by,
})

const distanceOf = (a: NameSpot, b: NameSpot): number => Math.hypot(a.side - b.side, a.lift - b.lift)

function slide(from: NameSpot, to: NameSpot, stepMs: number): NameSpot {
  const share = 1 - Math.exp(-stepMs / NAME_TIMES.slide)
  return {
    under: to.under,
    side: from.side + (to.side - from.side) * share,
    lift: from.lift + (to.lift - from.lift) * share,
  }
}

/** Whether a chip sliding to its new place would pass over another name. */
function crosses(person: NamePerson, state: NameState, others: readonly ShownName[], scale: number): boolean {
  const a = chipAt(asNamed(person), state.at, scale)
  const b = chipAt(asNamed(person), state.wanted, scale)
  const way: Box = {
    left: Math.min(a.left, b.left) - NAME_SPOTS.apart,
    right: Math.max(a.right, b.right) + NAME_SPOTS.apart,
    top: Math.min(a.top, b.top),
    bottom: Math.max(a.bottom, b.bottom),
  }
  return others.some((name) => touches(way, name.chip))
}
