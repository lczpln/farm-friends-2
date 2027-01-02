import { atDensity, countOf, FARM_REFUSAL, MONJOLO, QUALITY_TIERS, type RepairsView } from '@ff2/shared'
import type Phaser from 'phaser'
import { SOUND } from '../constants/audio'
import { DEPTH } from '../constants/depth'
import { HUD_SCENE } from '../constants/entryArt'
import { ACTION } from '../constants/interaction'
import { ITEM_BALLOON } from '../constants/itemBalloon'
import { BAG_FULL_NOTE } from '../constants/ui'
import type { ActionBubbles } from '../interaction/ActionBubbles'
import type { BubbleOption, Interactable } from '../interaction/Interactable'
import { waitWords } from '../ui/duration'
import { FramedProgressBar } from '../ui/kit/FramedProgressBar'
import { ItemBalloon } from '../world/ItemBalloon'
import type { FarmSession } from './FarmSession'
import type { FarmUi } from './FarmUi'
import { flyLoad } from './flyLoad'
import type { ScreenSpace } from './ScreenSpace'

const IDLE = 'monjolo_consertado'
/** The roof's tip from the foot, in art px: the fubá is made under it, and the bar and the balloon stand over it. */
const ROOF_X = atDensity(-14)
/** The mortar under it, where the corn goes in. */
const MORTAR_Y = atDensity(-12)
const CORN_FLIGHT = { afterMs: 0, everyMs: 150 }
const CYCLE_MS = 3100
// Slow fill, tip, spill, then a fast return under gravity.
const FRAME_ENDS = [0.4, 0.62, 0.79, 0.93, 0.97, 1]
const FRAMES = [
  'monjolo_enchendo',
  'monjolo_subindo',
  'monjolo_virando',
  'monjolo_despejando',
  'monjolo_virando',
  'monjolo_subindo',
]

export class Monjolo {
  private readonly bar: FramedProgressBar
  private readonly balloon: ItemBalloon
  private readonly reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true
  private previousPhase = 0

  constructor(
    private scene: Phaser.Scene,
    private session: FarmSession,
    private ui: FarmUi,
    space: ScreenSpace,
    private image: Phaser.GameObjects.Image,
    readonly pieceId: number,
    private visitorJob: () => RepairsView['mill'],
  ) {
    this.bar = new FramedProgressBar(scene, 0, 0, HUD_SCENE.progress, HUD_SCENE.progressFill)
      .setDepth(DEPTH.names + 1)
      .setVisible(false)
    this.balloon = new ItemBalloon(scene, this.reduced, () => ({
      x: Math.round(this.roofX),
      y: Math.round(this.top) - ITEM_BALLOON.above,
    }))
    ui.audio.load([SOUND.monjolo])
    session.on('answered', (command, outcome) => {
      if (outcome.refusal) return
      if (command.type === 'moerMilho') {
        ui.audio.play(SOUND.toolStowed)
        const corn = { itemId: MONJOLO.input, qty: MONJOLO.units, quality: command.quality }
        const inMortar = () => space.toScreen({ x: this.roofX, y: image.y + MORTAR_Y })
        if (!this.reduced) flyLoad(ui, [corn], inMortar, CORN_FLIGHT)
      }
      if (command.type === 'pegarFuba') {
        const land = () => {
          ui.bag.pulseButton(this.reduced)
          ui.audio.play(SOUND.toolTaken)
        }
        if (this.reduced) land()
        else ui.flying.fly(MONJOLO.product, space.toScreen(this.balloon.centre), () => ui.bag.buttonCentre(), 1, land)
      }
    })
  }

  get usable() {
    return this.session.canWork && this.image.name === IDLE
  }

  isReadyAt(x: number, y: number) {
    return this.usable && this.balloon.isTappedAt(x, y)
  }

  private get roofX() {
    return this.image.x + ROOF_X
  }

  private get top() {
    return this.image.y - this.image.displayHeight * this.image.originY
  }

  /** How long the fubá still takes. */
  private get wait(): string | undefined {
    const { store } = this.session
    const left = store.doc.mill ? store.doc.mill.readyAt - store.now() : 0
    return left > 0 ? waitWords(left) : undefined
  }

  bubble() {
    const text = this.wait ?? (this.session.store.doc.mill ? 'Pegar fubá' : 'Fazer fubá')
    return { iconId: MONJOLO.product, caption: { text } }
  }

  use(target: Interactable, bubbles: ActionBubbles, quality?: number) {
    if (!this.usable) return
    const { wait } = this
    if (quality !== undefined) this.grind(quality)
    else if (wait) this.ui.toast.showCooldown('Fubá', wait, MONJOLO.product)
    else if (this.session.store.doc.mill) this.collect()
    else this.pickCorn(target, bubbles)
  }

  /**
   * Asks which corn goes in. Plain corn with no other to pick starts at once; corn with stars is always asked about, as
   * it may be kept to sell or for an order.
   */
  private pickCorn(target: Interactable, bubbles: ActionBubbles) {
    const { inventory } = this.session.store.doc
    const options: (BubbleOption & { cornQuality: number })[] = []
    for (let tier = 0; tier < QUALITY_TIERS; tier++) {
      const count = countOf(inventory, MONJOLO.input, tier)
      if (count >= MONJOLO.units)
        options.push({
          action: ACTION.repairInfo,
          iconId: MONJOLO.input,
          count,
          cornQuality: tier,
          caption: tier ? { text: '', stars: tier } : { text: 'Comum' },
        })
    }
    if (!options.length) return this.sayCornMissing()
    this.ui.toast.show(`${MONJOLO.units} milhos viram 1 fubá em ${MONJOLO.hours} h`, MONJOLO.product)
    if (options.every(({ cornQuality }) => cornQuality === 0)) this.grind(0)
    else bubbles.showArc(target, options)
  }

  private grind(quality: number) {
    if (this.session.run({ type: 'moerMilho', quality }).refusal) this.sayCornMissing()
  }

  private sayCornMissing() {
    this.ui.toast.show('Precisa de dois milhos da mesma qualidade', MONJOLO.input)
  }

  /** Takes out the fubá that is ready, if nobody took it on the way here. */
  collect() {
    if (!this.usable || !this.session.store.doc.mill) return
    const { refusal } = this.session.run({ type: 'pegarFuba' })
    if (refusal === FARM_REFUSAL.bagFull) this.ui.toast.show(BAG_FULL_NOTE.text, BAG_FULL_NOTE.icon)
  }

  update(hidden: boolean, selectedPiece?: number) {
    const image = this.image
    if (hidden || !image.active || image.name !== IDLE) {
      this.bar.setVisible(false)
      this.balloon.show(undefined, true)
      return
    }
    const { store, canWork } = this.session
    const job = canWork ? store.doc.mill : this.visitorJob()
    const now = store.now()
    const working = !!job && now < job.readyAt
    this.bar.setVisible(working)
    // Visitors see the mill at work, but what waits in it is news for its owner only (Lucas 2027-01-01).
    const ready = canWork && !!job && !working
    this.balloon.show(ready ? MONJOLO.product : undefined, selectedPiece === this.pieceId)
    let frame = IDLE
    if (job && working) {
      const elapsed = Math.max(0, now - job.startedAt)
      this.bar.setPosition(this.roofX, this.top - atDensity(7)).setProgress(elapsed / (job.readyAt - job.startedAt))
      const phase = (elapsed % CYCLE_MS) / CYCLE_MS
      const index = this.reduced ? 1 : FRAME_ENDS.findIndex((end) => phase < end)
      frame = FRAMES[index]!
      if (phase < this.previousPhase && this.scene.cameras.main.worldView.contains(image.x, image.y))
        this.ui.audio.play(SOUND.monjolo, undefined, 0.38)
      this.previousPhase = phase
    } else if (job) this.previousPhase = 0
    if (image.frame.name !== frame) image.setFrame(frame)
  }
}
