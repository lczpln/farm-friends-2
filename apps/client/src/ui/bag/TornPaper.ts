import Phaser from 'phaser'
import { SEED_CARD_SCENE } from '../../constants/entryArt'
import { TEAR_FLECKS, TEAR_FOLDS, TEAR_HOLE, TEAR_LOOK, TEAR_SETTLE, type TearStep } from '../../constants/seedTear'
import { prefersReducedMotion } from '../kit/feel'
import { foldFrame } from './seedFacts'
import { foldOf, settleTear, tearFront, tearFrontAt, tearShows, tearSteps, type TearState } from './tearPose'

/** One row of the front: the sheet underneath, the strip's shade on it, and the strip itself. */
interface Band {
  row: number
  under: Phaser.GameObjects.Image
  shade: Phaser.GameObjects.Image
  fold: Phaser.GameObjects.Image
}

const HOLE_TOP = TEAR_HOLE.y - TEAR_HOLE.height / 2
const between = ([least, most]: readonly [number, number]) => Phaser.Math.Linear(least, most, Math.random())

/** The strip torn off the receipt: moves the front of the tear and draws what it uncovers. */
export class TornPaper {
  /** The sheet underneath goes under the receipt's round key, the folded strip over it. */
  readonly under: Phaser.GameObjects.Container
  readonly strip: Phaser.GameObjects.Container
  private readonly bands: Band[] = []

  constructor(
    private readonly scene: Phaser.Scene,
    /** The receipt's own rows: they settle as the paper is whole again. */
    private readonly paper: Phaser.GameObjects.Container,
    private readonly state: TearState,
    /** Paints the facts; asked for only when the paper is torn. */
    private readonly paint: () => string,
    /** Runs whenever the front has moved. */
    private readonly moved: (front: number) => void,
  ) {
    this.under = scene.add.container()
    this.strip = scene.add.container()
    this.under.once(Phaser.GameObjects.Events.DESTROY, () => this.stop())
    this.go()
  }

  /** Tears, or closes, from wherever the paper is. */
  toggle(): void {
    this.stop()
    this.state.open = !this.state.open
    this.go()
  }

  private go(): void {
    if (prefersReducedMotion()) settleTear(this.state)
    if (this.bands.length === 0 && (this.state.open || this.state.progress > 0)) this.makeBands()
    this.place()
    this.play(tearSteps(this.state))
  }

  private stop(): void {
    this.scene.tweens.killTweensOf([this.state, this.paper])
    this.paper.setY(0)
  }

  private makeBands(): void {
    const facts = this.paint()
    const { height } = TEAR_HOLE
    const { bandHeight, shade } = TEAR_LOOK
    const add = this.scene.add
    for (let row = 0; row < height; row += bandHeight) {
      this.bands.push({
        row,
        under: add.image(0, HOLE_TOP, facts).setOrigin(0),
        shade: add.image(0, HOLE_TOP, facts).setOrigin(0).setTint(shade.tint),
        fold: add.image(0, HOLE_TOP + TEAR_LOOK.foldTop, SEED_CARD_SCENE, foldFrame(0)).setOrigin(1, 0),
      })
    }
    this.under.add([...this.bands.map((band) => band.under), ...this.bands.map((band) => band.shade)])
    this.strip.add(this.bands.map((band) => band.fold))
  }

  private play([step, ...rest]: readonly TearStep[]): void {
    if (!step) {
      settleTear(this.state)
      return this.place()
    }
    if (step.flecks) this.throwFlecks(step.flecks)
    this.scene.tweens.add({
      targets: this.state,
      progress: step.to,
      slant: step.slant,
      duration: step.ms,
      ease: step.ease,
      onUpdate: () => this.place(),
      onComplete: () => {
        this.play(rest)
        if (!this.state.open && rest.length === 0) this.settle()
      },
    })
  }

  private settle(): void {
    this.scene.tweens.add({
      targets: this.paper.setY(TEAR_SETTLE.y),
      y: 0,
      duration: TEAR_SETTLE.ms,
      ease: 'Stepped',
      easeParams: [1],
    })
  }

  private place(): void {
    const shows = tearShows(this.state)
    this.under.setVisible(shows)
    this.strip.setVisible(shows)
    this.moved(shows ? tearFront(this.state) : TEAR_HOLE.width)
    if (!shows) return
    const fold = foldOf(this.state)
    for (const band of this.bands) this.placeBand(band, fold)
  }

  private placeBand({ row, under, shade, fold: strip }: Band, fold: number): void {
    const { width, height } = TEAR_HOLE
    const { bandHeight, shade: look, foldTop, foldOverlap } = TEAR_LOOK
    const front = tearFrontAt(this.state, row)
    under.setCrop(front, row, Math.max(0, width - front), bandHeight)
    const shadeTop = Math.max(row, look.rim)
    const shadeWidth = Math.min(look.width, width - look.untilRight - front)
    const shadeHeight = Math.min(row + bandHeight, height - look.rim) - shadeTop
    shade.setVisible(shadeWidth > 0 && shadeHeight > 0).setCrop(front, shadeTop, shadeWidth, shadeHeight)
    const [, , foldWidth, foldHeight] = TEAR_FOLDS[fold]!
    const stripTop = Math.max(0, row - foldTop)
    const stripHeight = Math.min(row - foldTop + bandHeight, foldHeight) - stripTop
    strip.setFrame(foldFrame(fold)).setX(front + foldOverlap)
    strip.setVisible(stripHeight > 0).setCrop(0, stripTop, foldWidth, stripHeight)
  }

  private throwFlecks(count: number): void {
    const { colours, sizes, side, drift, fall, ms } = TEAR_FLECKS
    for (let i = 0; i < count; i++) {
      const [width, height] = sizes[i % sizes.length]!
      const y = TEAR_HOLE.y + (i % 2 ? side : -side)
      const fleck = this.scene.add.rectangle(tearFront(this.state), y, width, height, colours[i % colours.length])
      this.strip.add(fleck)
      const duration = between(ms)
      this.scene.tweens.add({ targets: fleck, x: fleck.x + between(drift), duration })
      this.scene.tweens.add({
        targets: fleck,
        y: y + between(fall),
        duration,
        ease: 'Back.easeIn',
        onComplete: () => fleck.destroy(),
      })
    }
  }
}
