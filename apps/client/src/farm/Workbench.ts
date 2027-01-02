import {
  countOf,
  FARM_REFUSAL,
  hasWorkbench,
  MACHINES,
  WORKBENCH_FRAME,
  type MachineId,
  type RepairsView,
  type Vec2,
} from '@ff2/shared'
import type Phaser from 'phaser'
import { SOUND } from '../constants/audio'
import { DEPTH } from '../constants/depth'
import { HUD_SCENE } from '../constants/entryArt'
import { ACTION } from '../constants/interaction'
import { ITEM_BALLOON } from '../constants/itemBalloon'
import { BAG_FULL_NOTE, BAG_TAB_ICON } from '../constants/ui'
import type { ActionBubbles } from '../interaction/ActionBubbles'
import type { Interactable } from '../interaction/Interactable'
import { MachineCard } from '../ui/MachineCard'
import { OnFirstOpen } from '../ui/window/OnFirstOpen'
import { FramedProgressBar } from '../ui/kit/FramedProgressBar'
import { ItemBalloon } from '../world/ItemBalloon'
import type { FarmSession } from './FarmSession'
import type { FarmUi } from './FarmUi'
import type { ScreenSpace } from './ScreenSpace'

const WORKING = 'bancada_working'

/** The bench is a placed building. Everyone sees it at work; the craft belongs to the owner and follows the bench when moved. */
export class Workbench {
  private readonly card: OnFirstOpen<MachineCard>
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
    this.card = new OnFirstOpen(() => new MachineCard(scene, (id) => this.start(id)))
    this.bar = new FramedProgressBar(scene, 0, 0, HUD_SCENE.progress, HUD_SCENE.progressFill)
      .setDepth(DEPTH.names + 1)
      .setVisible(false)
    this.balloon = new ItemBalloon(scene, this.reduced, () => ({
      x: Math.round(image.x),
      y: Math.round(this.top) - ITEM_BALLOON.above,
    }))
    session.on('answered', (command, outcome) => {
      if (command.type === 'construirMaquina' && !outcome.refusal) ui.audio.play(SOUND.toolStowed)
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

  get isOpen(): boolean {
    return this.card.isOpen
  }
  get ready() {
    const { store, canWork } = this.session
    return canWork && !!store.doc.bench && store.now() >= store.doc.bench.readyAt
  }
  /** Whether a world point is on the balloon of a machine that is ready. */
  isReadyAt(x: number, y: number): boolean {
    return this.balloon.isTappedAt(x, y)
  }
  private get top() {
    return this.image.y - this.image.displayHeight * this.image.originY
  }
  get countdown() {
    const { store } = this.session
    const job = store.doc.bench
    if (!job) return
    const minutes = Math.max(1, Math.ceil((job.readyAt - store.now()) / 60000))
    return (
      MACHINES[job.machine].name +
      ' · ' +
      (minutes >= 60 ? Math.floor(minutes / 60) + ' h ' : '') +
      (minutes % 60) +
      ' min'
    )
  }

  showRecipes(target: Interactable, bubbles: ActionBubbles) {
    const doc = this.session.store.doc
    if (!doc.recipes.length) {
      this.ui.toast.show('Aprenda uma receita com Dona Cida', 'receita')
      return
    }
    bubbles.showArc(
      target,
      doc.recipes.map((machine) => {
        const recipe = MACHINES[machine]
        const short = Object.entries(recipe.materials).some(([id, qty]) => countOf(doc.inventory, id) < qty)
        return { action: ACTION.workbench, machine, iconId: machine, empty: short, caption: { text: recipe.name } }
      }),
    )
  }

  /** A greyed recipe can still be inspected. Only a paid craft can be confirmed. */
  inspect(machine: MachineId) {
    this.card.get().show(machine, this.session.store.doc)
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
    const { refusal } = this.session.run({ type: 'construirMaquina', machine })
    if (refusal) {
      this.ui.audio.play(SOUND.denied)
      this.ui.toast.show('Faltam materiais', machine)
    }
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
