import {
  FARM_REFUSAL,
  hasWorkbench,
  MACHINES,
  WORKBENCH_FRAME,
  type MachineId,
  type ItemStack,
  type RepairsView,
  type Vec2,
} from '@ff2/shared'
import type Phaser from 'phaser'
import { SOUND } from '../constants/audio'
import { DEPTH } from '../constants/depth'
import { HUD_SCENE } from '../constants/entryArt'
import { ITEM_BALLOON } from '../constants/itemBalloon'
import { BAG_FULL_NOTE, BAG_TAB_ICON } from '../constants/ui'
import { WORKBENCH_LOADING, WORKBENCH_TEXT } from '../constants/workbench'
import { waitWords } from '../ui/duration'
import { FramedProgressBar } from '../ui/kit/FramedProgressBar'
import { machineBook } from '../ui/MachineBook'
import { ItemBalloon } from '../world/ItemBalloon'
import type { FarmSession } from './FarmSession'
import type { FarmUi } from './FarmUi'
import { flyLoad } from './flyLoad'
import type { ScreenSpace } from './ScreenSpace'

const WORKING = 'bancada_working'

/** What is seen leaving the Bolsa for a machine: a few of each material. */
function loadOf(machine: MachineId): ItemStack[] {
  return Object.entries(MACHINES[machine].materials).map(([itemId, qty]) => ({
    itemId,
    qty: Math.min(qty, WORKBENCH_LOADING.most),
    quality: 0,
  }))
}

/** The bench is a placed building. Everyone sees it at work; the craft belongs to the owner and follows the bench when moved. */
export class Workbench {
  private readonly bar: FramedProgressBar
  private readonly balloon: ItemBalloon
  private readonly reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true
  private sounded?: number
  private flight?: { machine: MachineId; from: Vec2 }
  constructor(
    scene: Phaser.Scene,
    private readonly session: FarmSession,
    private readonly ui: FarmUi,
    private readonly space: ScreenSpace,
    private readonly image: Phaser.GameObjects.Image,
    readonly pieceId: number,
    private readonly visitorJob: () => RepairsView['bench'],
  ) {
    this.bar = new FramedProgressBar(scene, 0, 0, HUD_SCENE.progress, HUD_SCENE.progressFill)
      .setDepth(DEPTH.names + 1)
      .setVisible(false)
    this.balloon = new ItemBalloon(scene, this.reduced, () => ({
      x: Math.round(image.x),
      y: Math.round(this.top) - ITEM_BALLOON.above,
    }))
    session.on('answered', (command, outcome) => {
      if (command.type === 'construirMaquina' && !outcome.refusal) {
        ui.audio.play(SOUND.toolStowed)
        const onBench = () => space.toScreen({ x: image.x, y: (image.y + this.top) / 2 })
        if (!this.reduced) flyLoad(ui, loadOf(command.machine), onBench, WORKBENCH_LOADING)
      }
      if (command.type !== 'pegarMaquina' || !this.flight) return
      const { machine, from } = this.flight
      this.flight = undefined
      if (outcome.refusal) return
      const land = () => {
        ui.bag.pulseButton(this.reduced)
        ui.audio.play(SOUND.toolTaken)
      }
      if (this.reduced) land()
      else ui.flying.fly(machine, from, () => ui.bag.buttonCentre(), 1, land)
    })
  }

  get ready() {
    const { store, canWork } = this.session
    return canWork && !!store.doc.bench && store.now() >= store.doc.bench.readyAt
  }
  /** Whether a world point is on the balloon of a machine that is ready. */
  isReadyAt(x: number, y: number): boolean {
    return this.balloon.isTappedAt(x, y)
  }
  /** Something is being made on it, or waits to be taken. */
  get isBusy() {
    return !!this.session.store.doc.bench
  }
  private get top() {
    return this.image.y - this.image.displayHeight * this.image.originY
  }
  /** How long the machine on the bench still takes. */
  private get wait(): string | undefined {
    const { store } = this.session
    const { bench } = store.doc
    return bench && !this.ready ? waitWords(bench.readyAt - store.now()) : undefined
  }

  /** The bubble that opens the book, or says what is being made and for how long. */
  bubble(): { iconId?: string; caption: { text: string } } {
    const { wait } = this
    return wait
      ? { iconId: this.session.store.doc.bench!.machine, caption: { text: wait } }
      : { caption: { text: WORKBENCH_TEXT.verb } }
  }

  /** Opens the recipe book; the bench makes one machine at a time, so meanwhile it only tells how long. */
  use(): void {
    const { session, ui } = this
    const { bench } = session.store.doc
    if (this.ready) this.collect()
    else if (bench) ui.toast.showCooldown(MACHINES[bench.machine].name, this.wait!, bench.machine)
    else
      ui.bag.open([
        machineBook(
          () => session.store.doc,
          (machine) => this.start(machine),
          (text, icon) => {
            ui.audio.play(SOUND.denied)
            ui.toast.show(text, icon)
          },
        ),
      ])
  }

  collect() {
    const { bench } = this.session.store.doc
    if (!bench || !this.ready) return
    const from = this.space.toScreen(this.balloon.centre)
    const { refusal } = this.session.run({ type: 'pegarMaquina' })
    if (!refusal) this.flight = { machine: bench.machine, from }
    else if (refusal === FARM_REFUSAL.bagFull) {
      this.ui.audio.play(SOUND.denied)
      this.ui.toast.show(BAG_FULL_NOTE.text, BAG_TAB_ICON.bag)
    }
  }

  private start(machine: MachineId) {
    const { ui } = this
    const { refusal } = this.session.run({ type: 'construirMaquina', machine })
    if (!refusal) {
      ui.bag.close()
      return
    }
    ui.audio.play(SOUND.denied)
    ui.toast.show(WORKBENCH_TEXT.changed, machine)
    ui.bag.refresh()
  }

  update(hidden: boolean, selectedPiece?: number) {
    const { store, canWork } = this.session
    const image = this.image
    if (
      !image.active ||
      hidden ||
      (canWork && !hasWorkbench(store.doc)) ||
      (image.frame.name !== WORKBENCH_FRAME && image.frame.name !== WORKING)
    ) {
      this.bar.setVisible(false)
      this.balloon.show(undefined, true)
      return
    }
    const job = canWork ? store.doc.bench : this.visitorJob()
    const working = !!job && store.now() < job.readyAt
    const frame = working ? WORKING : WORKBENCH_FRAME
    if (image.frame.name !== frame) image.setFrame(frame)
    this.bar.setVisible(working)
    // What waits on it is news for its owner only (Lucas 2027-01-02).
    this.balloon.show(this.ready ? store.doc.bench?.machine : undefined, selectedPiece === this.pieceId)
    if (!job) return
    if (working) {
      this.bar
        .setPosition(image.x, this.top - 14)
        .setProgress((store.now() - job.startedAt) / (job.readyAt - job.startedAt))
      return
    }
    if (canWork && this.sounded !== job.startedAt) {
      this.sounded = job.startedAt
      this.ui.audio.play(SOUND.buildDone)
    }
  }
}
