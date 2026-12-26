import { TILE_HALF_HEIGHT, TILE_HALF_WIDTH, tileToWorld, vec2, type Vec2 } from '@ff2/shared'
import type Phaser from 'phaser'
import type { GameAudio } from '../audio/GameAudio'
import { SOUND } from '../constants/audio'
import { CHORE_PIN, CHORE_PIN_FEEL } from '../constants/chores'
import type { Box } from '../names/nameBox'
import type { NameNeighbour, NameSurroundings } from '../names/PlayerNames'
import { shakeFeel } from '../ui/kit/feel'
import { pictureBox } from '../world/pictureBox'
import { viewOf } from '../world/viewWindow'
import type { WorldBounds } from '../world/worldBounds'
import type { ChoreNumber, ChoreWork, PlotsChore } from './ChoreList'
import { ChorePin } from './ChorePin'
import type { ChoreNumbers } from './FarmerChores'
import { choosePoses, liftOff, type Overhead } from './pinPose'

const CELL_CENTRE = 0.5

/** What scripted checks read of a pin: its number, and the middle of its disc (world px). */
export interface ChorePinView {
  number: number
  x: number
  y: number
}

export interface ChorePinsParts {
  scene: Phaser.Scene
  audio: Pick<GameAudio, 'play'>
  /** The picture of a map piece as it stands now; undefined when it is gone. */
  imageOf: (pieceId: number) => Phaser.GameObjects.Image | undefined
  /** The pictures of everything one may tap. */
  tappable: () => readonly Phaser.GameObjects.Image[]
  /** The torches' flames (`torchFlames`). */
  flames: readonly Box[]
  /** What else hangs over the ground now; `standAgain` when more comes up. */
  overhead: () => Overhead
  /** A finger is marking plots now. */
  isPainting: () => boolean
}

/**
 * The numbers over what the farmer was told to do (Lucas 2026-12-25): one pin a thing, 1 on the next he gets to. As he
 * gets to a thing its pin folds away, then the others count down. A pin leans aside where it would hide another number,
 * something one may tap or a theft's bar. The players' names and the answers to a touch keep off them.
 */
export class ChorePins implements ChoreNumbers, NameNeighbour {
  private readonly pins = new Map<number, { pin: ChorePin; work: ChoreWork }>()
  private wanted: readonly ChoreNumber[] = []
  /** The pins do not show what is wanted yet. */
  private isBehind = false
  /** The scene's time from which the others may count down: never two limes at once (critic). */
  private countsAt = 0
  private posedAtZoom = 0

  constructor(private readonly parts: ChorePinsParts) {}

  show(numbers: readonly ChoreNumber[]): void {
    this.wanted = numbers
    this.isBehind = true
    const kept = new Set(numbers.map(({ chore }) => chore.id))
    for (const [id, { pin }] of this.pins) {
      if (kept.has(id)) continue
      this.countsAt = this.parts.scene.time.now + pin.leave()
      this.pins.delete(id)
    }
    this.update()
  }

  refuse(tapped?: ChoreWork): void {
    const { scene, audio } = this.parts
    audio.play(SOUND.denied)
    for (const { pin } of this.pins.values()) pin.refuse()
    const picture = tapped && this.pictureOf(tapped)
    if (picture) shakeFeel(scene, [picture], CHORE_PIN_FEEL.refuse)
  }

  /** Once a frame: each pin stands on its thing, however far the camera is. */
  update(): void {
    const { scene } = this.parts
    const camera = scene.cameras.main
    if (this.isBehind && scene.time.now >= this.countsAt) this.catchUp()
    else if (camera.zoom !== this.posedAtZoom) this.setPoses()
    const view = viewOf(camera)
    for (const { pin, work } of this.pins.values()) pin.standAt(this.tipOver(work), view, camera.zoom)
  }

  /** Something came up over the ground: the numbers it meets lean off it, and stay so until the next one folds. */
  standAgain(): void {
    if (this.pins.size > 0) this.setPoses()
  }

  /** The chore whose number is at a world point; the nearest miss counts too when the finger is on nothing else. */
  choreAt(x: number, y: number, isOnNothing: boolean): number | undefined {
    let found: { id: number; miss: number; depth: number } | undefined
    for (const [id, { pin }] of this.pins) {
      const miss = pin.missBy(x, y)
      if (miss === undefined || (miss > 0 && !isOnNothing)) continue
      const { depth } = pin
      // Where two overlap, the finger is on the one in front.
      if (!found || miss < found.miss || (miss === found.miss && depth > found.depth)) found = { id, miss, depth }
    }
    return found?.id
  }

  /** Where a chore's pin stands (its beak's tip, world px); undefined while it has none on show. */
  tipOf(choreId: number): Vec2 | undefined {
    const known = this.pins.get(choreId)
    const tip = known && this.tipOver(known.work)
    return tip && vec2(tip.x, tip.y - known.pin.lift)
  }

  /** What the pins cover now (world px). */
  get covers(): Box[] {
    return [...this.pins.values()].flatMap(({ pin }) => pin.cover ?? [])
  }

  appendToNames(around: NameSurroundings): void {
    around.boxes.push(...this.covers)
  }

  get views(): ChorePinView[] {
    return [...this.pins.values()].flatMap(({ pin }) => (pin.middle ? [{ number: pin.number, ...pin.middle }] : []))
  }

  /** Each pin wears its number now, and what has none yet gets a pin. */
  private catchUp(): void {
    this.isBehind = false
    for (const { chore, number } of this.wanted) {
      let standing = this.pins.get(chore.id)
      if (!standing) {
        // Under the finger the plots count their energy: their number waits for it to lift (critic).
        if (chore.work.kind === 'plots' && this.parts.isPainting()) {
          this.isBehind = true
          continue
        }
        standing = { pin: new ChorePin(this.parts.scene), work: chore.work }
        this.pins.set(chore.id, standing)
      }
      standing.pin.setNumber(number)
    }
    this.setPoses()
  }

  private setPoses(): void {
    const { scene, tappable, flames } = this.parts
    const overhead = this.parts.overhead()
    const camera = scene.cameras.main
    const { zoom } = camera
    this.posedAtZoom = zoom
    const isAway = zoom < CHORE_PIN.awayBelowZoom
    const numbered = new Set<Phaser.GameObjects.Image>()
    const standing = [...this.pins.values()].flatMap(({ pin, work }) => {
      const tip = this.tipOver(work)
      if (!tip) return []
      const image = this.pictureOf(work)
      if (image) numbered.add(image)
      const thing = image ? pictureBox(image) : cellBox(tip)
      const lift = liftOff(overhead, tip)
      return [{ pin, lift, pose: pin.pose, tip: vec2(tip.x, tip.y - lift), thing }]
    })
    // In a building the yard's pictures are still there, only this camera leaves them out.
    const others = tappable().filter((image) => image.willRender(camera) && !numbered.has(image))
    const around = { view: boxOf(viewOf(camera)), things: others.map(pictureBox), flames, overhead }
    const poses = choosePoses(standing, around, isAway, 1 / zoom)
    standing.forEach(({ pin, lift }, i) => pin.stand(poses[i]!, isAway, lift))
  }

  /** The picture of the thing as it stands now; none for plots, or when it is gone. */
  private pictureOf(work: ChoreWork): Phaser.GameObjects.Image | undefined {
    if (work.kind === 'plots') return undefined
    return work.kind === 'wild' ? this.parts.imageOf(work.pieceId) : work.errand.picture()
  }

  private tipOver(work: ChoreWork): Vec2 | undefined {
    if (work.kind === 'plots') return middleOf(work)
    const image = this.pictureOf(work)
    if (!image?.visible) return undefined
    const { heightShare, least, most } = CHORE_PIN.tip
    const height = image.displayHeight * image.originY
    return vec2(image.x, image.y - Math.min(most, Math.max(least, height * heightShare)))
  }
}

const middleOf = ({ cell }: PlotsChore): Vec2 => tileToWorld(cell.u + CELL_CENTRE, cell.v + CELL_CENTRE, vec2())

const boxOf = ({ x, y, width, height }: WorldBounds): Box => ({ left: x, right: x + width, top: y, bottom: y + height })

/** The box round a cell (world px), from its middle. */
const cellBox = ({ x, y }: Vec2): Box => ({
  left: x - TILE_HALF_WIDTH,
  right: x + TILE_HALF_WIDTH,
  top: y - TILE_HALF_HEIGHT,
  bottom: y + TILE_HALF_HEIGHT,
})
