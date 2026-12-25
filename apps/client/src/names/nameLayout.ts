import { NAME_BODY, NAME_COST, NAME_SPOTS, NAME_STRING } from '../constants/nameTags'
import { eyesOf, faceOf, touches, wholeBodyOf, type Box, type NameBody } from './nameBox'

/** Someone whose name wants a place. */
export interface NamedBody extends NameBody {
  /** The chip's size (world px). */
  readonly width: number
  readonly height: number
  /** Tapped or speaking: with no clean place, any whose chip covers nobody's face will do. */
  readonly mustShow: boolean
}

/** Where a chip is, from its plain place: centred right over its owner's head, or right under their feet. */
export interface NameSpot {
  readonly under: boolean
  /** World px to the right of the owner. */
  readonly side: number
  /** World px over the plain place; 0 under the feet. */
  readonly lift: number
}

/** Everybody who stands on the map; who walks is not in it, or names would hop at each passer-by. */
export interface NameCrowd {
  /** The most important first; a name on show in a good place goes before them, unless they must show. */
  readonly names: readonly NamedBody[]
  readonly bodies: readonly NameBody[]
  /** What else hangs over the map: a villager's tag, a bar. */
  readonly obstacles: readonly Box[]
  /** World px in one art px of the screen: names keep their size with the camera away. */
  readonly scale: number
}

export interface NameLayout {
  readonly spots: ReadonlyMap<string, NameSpot>
  /** Who was placed first, so the next layout asks the same names to give way. */
  readonly order: readonly string[]
}

export const NO_NAMES: NameLayout = { spots: new Map(), order: [] }

/** Where a chip is (world px) at a spot. */
export function chipAt(name: NamedBody, spot: NameSpot, scale: number): Box {
  const left = name.x + spot.side - name.width / 2
  const right = left + name.width
  if (spot.under) {
    const top = name.y + NAME_SPOTS.underFeet.world + NAME_SPOTS.underFeet.beak * scale
    return { left, right, top, bottom: top + name.height }
  }
  const bottom = name.y - name.head - NAME_SPOTS.gap * scale - spot.lift
  return { left, right, top: bottom - name.height, bottom }
}

/** The string from a raised chip down to its owner's head; undefined where the beak reaches. */
export function stringAt(name: NamedBody, spot: NameSpot, scale: number): Box | undefined {
  if (spot.under || spot.lift < NAME_STRING.fromRise * scale) return undefined
  const half = (NAME_STRING.halfWidth + NAME_STRING.rim) * scale
  return {
    left: name.x - half,
    right: name.x + half,
    top: chipAt(name, spot, scale).bottom,
    bottom: name.y - name.head - NAME_STRING.overHead,
  }
}

interface Place {
  readonly spot: NameSpot
  readonly chip: Box
  readonly string: Box | undefined
  readonly cost: number
  /** Where the name is now. */
  readonly stays: boolean
}

/** A name and every place it may take, the cheapest first. */
interface Seeker {
  readonly name: NamedBody
  readonly places: readonly Place[]
  /** On show in a place that is still clean. */
  readonly settled: boolean
  /** All its places together: names whose reaches never touch are none of each other's business. */
  readonly reach: Box
}

interface Picture {
  readonly seekers: readonly Seeker[]
  readonly places: readonly Place[]
  readonly cost: number
}

const isFlawed = (place: Place): boolean => place.cost >= NAME_COST.flaw

const EMPTY: Picture = { seekers: [], places: [], cost: 0 }

/** Sideways places from the plain one outwards (steps of NAME_SPOTS.sideStep). */
const SIDE_STEPS: readonly number[] = (() => {
  const steps = [0]
  for (let i = 1; i * NAME_SPOTS.sideStep <= NAME_SPOTS.mostSide; i++) steps.push(-i, i)
  return steps
})()

const isNear = (body: NameBody, chip: Box, pad: number) => body.x > chip.left - pad && body.x < chip.right + pad

/** Whether a chip hangs right over somebody's head, where it would read as their name. */
const hangsOverHead = (chip: Box, body: NameBody, scale: number): boolean => {
  if (body.named === 'never' || !isNear(body, chip, NAME_SPOTS.otherReach * scale)) return false
  const room = body.y - body.head - chip.bottom
  return room > -NAME_SPOTS.otherReach && room < NAME_SPOTS.otherHeadRoom * scale
}

/** The same for a chip right under somebody's feet. */
const liesAtFeet = (chip: Box, body: NameBody, scale: number): boolean => {
  if (body.named !== 'around' || !isNear(body, chip, NAME_SPOTS.apart * scale)) return false
  return body.y < chip.bottom && chip.top - body.y < NAME_SPOTS.otherFeetRoom * scale
}

const isSomebodyElses = (chip: Box, body: NameBody, scale: number): boolean =>
  hangsOverHead(chip, body, scale) || liesAtFeet(chip, body, scale)

/** All the map a name's place may depend on: as far as its chip goes, and the room it leaves around others. */
function rangeOf(name: NamedBody, mostSide: number, mostRise: number, scale: number): Box {
  const highest = chipAt(name, { under: false, side: 0, lift: mostRise }, scale)
  const lowest = chipAt(name, { under: true, side: 0, lift: 0 }, scale)
  const aside = Math.max(0, mostSide) + NAME_BODY.halfWidth + NAME_SPOTS.otherReach * scale
  return {
    left: highest.left - aside,
    right: highest.right + aside,
    top: highest.top - NAME_SPOTS.otherFeetRoom * scale,
    bottom: lowest.bottom + NAME_SPOTS.otherHeadRoom * scale,
  }
}

/**
 * Every clean place for one name given who stands around. One that must show may also hang where it reads as somebody
 * else's, or, worse, by a string over a face.
 */
function seekerFor(name: NamedBody, crowd: NameCrowd, before: NameSpot | undefined): Seeker | undefined {
  const { scale } = crowd
  const mostSide = Math.min(name.width / 2 - NAME_SPOTS.ownerInside * scale, NAME_SPOTS.mostSide * scale)
  // The camera away leaves more world between people on the screen's own scale, so a name may rise a little more.
  const mostRise = NAME_SPOTS.mostRise * (0.5 + scale / 2)
  const range = rangeOf(name, mostSide, mostRise, scale)
  const others = crowd.bodies.filter((body) => body.id !== name.id && touches(wholeBodyOf(body), range))
  const obstacles = crowd.obstacles.filter((box) => touches(box, range))
  const faces = others.map(faceOf)
  const eyes = others.map(eyesOf)
  const wholes = others.map(wholeBodyOf)
  const places: Place[] = []
  const readsWrong = (chip: Box): number => (others.some((body) => isSomebodyElses(chip, body, scale)) ? 1 : 0)

  const offer = (spot: NameSpot, chip: Box, string: Box | undefined, flaws: number) => {
    if (flaws > 0 && !name.mustShow) return
    const moved = before !== undefined && (before.under !== spot.under || Math.abs(before.side - spot.side) >= scale)
    const stays = before !== undefined && !moved && Math.abs(before.lift - spot.lift) < NAME_SPOTS.riseStep * scale
    places.push({
      spot,
      chip,
      string,
      cost:
        spot.lift / scale +
        (Math.abs(spot.side) / scale) * NAME_COST.side +
        (spot.under ? NAME_COST.underFeet : 0) +
        (moved ? NAME_COST.moves : 0) +
        flaws * NAME_COST.flaw,
      stays,
    })
  }

  for (const step of SIDE_STEPS) {
    const side = step * NAME_SPOTS.sideStep * scale
    if (Math.abs(side) > Math.max(0, mostSide)) continue
    for (let lift = 0; lift <= mostRise; lift += NAME_SPOTS.riseStep * scale) {
      const spot = { under: false, side, lift }
      const chip = chipAt(name, spot, scale)
      if (faces.some((face) => touches(chip, face)) || obstacles.some((box) => touches(chip, box))) continue
      const string = stringAt(name, spot, scale)
      if (string && obstacles.some((box) => touches(string, box))) continue
      const crossesFace = string !== undefined && eyes.some((face) => touches(string, face))
      offer(spot, chip, string, readsWrong(chip) + (crossesFace ? 2 : 0))
    }
    const spot = { under: true, side, lift: 0 }
    const chip = chipAt(name, spot, scale)
    if (wholes.some((body) => touches(chip, body)) || obstacles.some((box) => touches(chip, box))) continue
    offer(spot, chip, undefined, readsWrong(chip))
  }
  if (places.length === 0) return undefined
  places.sort((a, b) => a.cost - b.cost)
  return { name, places, settled: places.some((place) => place.stays && !isFlawed(place)), reach: reachOf(places) }
}

function reachOf(places: readonly Place[]): Box {
  let { left, right, top, bottom } = places[0]!.chip
  for (const { chip } of places) {
    left = Math.min(left, chip.left)
    right = Math.max(right, chip.right)
    top = Math.min(top, chip.top)
    bottom = Math.max(bottom, chip.bottom)
  }
  return { left: left - NAME_SPOTS.apart, right: right + NAME_SPOTS.apart, top, bottom }
}

function clash(a: Place, b: Place): boolean {
  const apart = NAME_SPOTS.apart
  if (
    a.chip.left < b.chip.right + apart &&
    a.chip.right > b.chip.left - apart &&
    a.chip.top < b.chip.bottom + 1 &&
    a.chip.bottom > b.chip.top - 1
  )
    return true
  return (a.string !== undefined && touches(a.string, b.chip)) || (b.string !== undefined && touches(b.string, a.chip))
}

/**
 * Each name in turn takes its cheapest place the ones before it left; undefined when one is left without. With `keeps`
 * who has a place stays there, and the others take what is left.
 */
function pictureOf(seekers: readonly Seeker[], keeps = false): Picture | undefined {
  const taken: Place[] = []
  const isFree = (place: Place) => !taken.some((other) => clash(place, other))
  const chosen = seekers.map((seeker) => {
    const kept = keeps ? seeker.places.find((place) => place.stays && isFree(place)) : undefined
    if (kept) taken.push(kept)
    return kept
  })
  for (const [index, seeker] of seekers.entries()) {
    if (chosen[index]) continue
    const place = seeker.places.find(isFree)
    if (!place) return undefined
    taken.push(place)
    chosen[index] = place
  }
  const places = chosen as Place[]
  return { seekers, places, cost: costOf(places) }
}

const costOf = (places: readonly Place[]): number => places.reduce((cost, place) => cost + place.cost, 0)

/**
 * The cheapest picture that shows all these names: each where it is, the last order again, those in front first, those
 * behind first, then with neighbours in the line swapped. A `quick` look stops there.
 */
function cheapestPicture(seekers: readonly Seeker[], lastOrder: readonly string[], quick = false): Picture | undefined {
  let best: Picture | undefined
  const attempt = (order: readonly Seeker[], extra: number, keeps = false) => {
    const picture = pictureOf(order, keeps)
    if (picture && (!best || picture.cost + extra < best.cost)) best = { ...picture, cost: picture.cost + extra }
  }
  const rank = (seeker: Seeker) => {
    const at = lastOrder.indexOf(seeker.name.id)
    return at < 0 ? lastOrder.length : at
  }
  const front = [...seekers].sort((a, b) => b.name.y - a.name.y)
  const again = [...seekers].sort((a, b) => rank(a) - rank(b) || a.name.y - b.name.y)
  attempt(again, 0, true)
  attempt(again, 0)
  attempt(front, NAME_COST.reorders)
  attempt([...front].reverse(), NAME_COST.reorders)
  if (quick) return best
  if (!best)
    for (const first of front) attempt([first, ...front.filter((other) => other !== first)], NAME_COST.reorders)
  const order = best?.seekers ?? []
  for (let i = 0; i + 1 < order.length; i++) {
    const swapped = [...order]
    swapped[i] = order[i + 1]!
    swapped[i + 1] = order[i]!
    attempt(swapped, NAME_COST.reorders)
  }
  return best
}

const flawsIn = (picture: Picture): number =>
  picture.places.reduce((flaws, place) => flaws + Math.floor(place.cost / NAME_COST.flaw), 0)

/** One more name in a picture where all the others stay, or a single one moves aside for it. */
function withRoomFor(seeker: Seeker, { seekers, places }: Picture): Picture | undefined {
  const asides = new Map<Place, readonly Place[]>()
  /** Where a name could go with all the others where they are. */
  const asidesOf = (mover: Place): readonly Place[] => {
    let found = asides.get(mover)
    if (!found) {
      const others = places.filter((other) => other !== mover)
      found = seekers[places.indexOf(mover)]!.places.filter(
        (aside) => (!isFlawed(aside) || isFlawed(mover)) && !others.some((other) => clash(aside, other)),
      )
      asides.set(mover, found)
    }
    return found
  }
  for (const place of seeker.places) {
    if (isFlawed(place)) break
    const [mover, another] = places.filter((other) => clash(place, other))
    if (another) continue
    const aside = mover && asidesOf(mover).find((free) => !clash(free, place))
    if (mover && !aside) continue
    const all = [...places.map((other) => (other === mover ? aside! : other)), place]
    return { seekers: [...seekers, seeker], places: all, cost: costOf(all) }
  }
  return undefined
}

/** As many names as fit, asked in this order. */
function fill(line: readonly Seeker[], lastOrder: readonly string[], quick = false): Picture {
  let picture = EMPTY
  for (const seeker of line) {
    const next = cheapestPicture([...picture.seekers, seeker], lastOrder, quick)
    // A name never pushes one that must show into a worse place.
    if (next && (seeker.name.mustShow || flawsIn(next) === flawsIn(picture))) picture = next
    else if (!quick) picture = withRoomFor(seeker, picture) ?? picture
  }
  return picture
}

/**
 * One crowd's names: all of them if they fit, else as many as can, where one never costs two others their place unless
 * it is on show already.
 */
function layOutCrowd(line: readonly Seeker[], lastOrder: readonly string[]): Picture {
  const all = cheapestPicture(line, lastOrder)
  if (all && flawsIn(all) === 0) return all
  let best = fill(line, lastOrder)
  if (line.length - best.seekers.length < 2) return best
  // The least important first: with the same gain, theirs is the name to go.
  for (const wide of [...line].reverse()) {
    if (wide.name.mustShow || wide.settled || !best.seekers.includes(wide)) continue
    const without = fill([...line.filter((other) => other !== wide), wide], lastOrder, true)
    if (without.seekers.length > best.seekers.length) best = without
  }
  return best
}

/** Splits the names into crowds whose places never touch another crowd's, keeping each in its order. */
function crowdsOf(seekers: readonly Seeker[]): Seeker[][] {
  const crowds: Seeker[][] = []
  for (const seeker of seekers) {
    const joined = crowds.filter((crowd) => crowd.some((other) => touches(seeker.reach, other.reach)))
    for (const crowd of joined) crowds.splice(crowds.indexOf(crowd), 1)
    crowds.push([...joined.flat(), seeker])
  }
  const place = new Map(seekers.map((seeker, index) => [seeker, index]))
  for (const crowd of crowds) crowd.sort((a, b) => place.get(a)! - place.get(b)!)
  return crowds
}

/** Who must show, then whose name is well where it is: another name never takes its place, however important. */
const turnOf = ({ name, settled }: Seeker): number => (name.mustShow ? 0 : settled ? 1 : 2)

/**
 * Finds a place for the names of who stands on the map: near their owner, over the head or under the feet, never over
 * anybody's face, never where they would read as somebody else's. A name with no such place is left out. `before` is
 * the layout on show: names keep their places unless a move is well worth it.
 */
export function layOutNames(crowd: NameCrowd, before: NameLayout = NO_NAMES): NameLayout {
  const seekers = crowd.names
    .flatMap((name) => seekerFor(name, crowd, before.spots.get(name.id)) ?? [])
    .sort((a, b) => turnOf(a) - turnOf(b))
  const spots = new Map<string, NameSpot>()
  const order: string[] = []
  for (const line of crowdsOf(seekers)) {
    const picture = layOutCrowd(line.slice(0, NAME_SPOTS.mostTogether), before.order)
    picture.seekers.forEach(({ name }, index) => {
      spots.set(name.id, picture.places[index]!.spot)
      order.push(name.id)
    })
  }
  return { spots, order }
}
