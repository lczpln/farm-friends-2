import { countOf, FARM_REFUSAL, hasWorkbench, MACHINES, WORKBENCH_FRAME, type MachineId, type Vec2 } from '@ff2/shared'
import type Phaser from 'phaser'
import { SOUND } from '../constants/audio'
import { DEPTH } from '../constants/depth'
import { ICONS_KEY } from '../constants/entry'
import { HUD_SCENE } from '../constants/entryArt'
import { ACTION } from '../constants/interaction'
import { BAG_FULL_NOTE, BAG_TAB_ICON } from '../constants/ui'
import type { ActionBubbles } from '../interaction/ActionBubbles'
import type { Interactable } from '../interaction/Interactable'
import { MachineCard } from '../ui/MachineCard'
import { iconFrame } from '../ui/icons'
import { FramedProgressBar } from '../ui/kit/FramedProgressBar'
import type { FarmSession } from './FarmSession'
import type { FarmUi } from './FarmUi'
import type { ScreenSpace } from './ScreenSpace'

const WORKING = 'bancada_working'

/** The bench is a placed building. Its craft belongs to the owner and follows the bench when moved. */
export class Workbench {
  private card?: MachineCard
  private readonly bar: FramedProgressBar
  private readonly icon: Phaser.GameObjects.Image
  private readonly reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true
  private sounded?: number
  private flight?: { machine: MachineId; from: Vec2 }
  constructor(
    private readonly scene: Phaser.Scene,
    private readonly session: FarmSession,
    private readonly ui: FarmUi,
    private readonly space: ScreenSpace,
    private readonly image: Phaser.GameObjects.Image,
  ) {
    this.bar = new FramedProgressBar(scene, 0, 0, HUD_SCENE.progress, HUD_SCENE.progressFill)
      .setDepth(DEPTH.names + 1)
      .setVisible(false)
    this.icon = scene.add
      .image(0, 0, ICONS_KEY)
      .setDepth(DEPTH.names + 1)
      .setVisible(false)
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

  get open() {
    return !!this.card?.open
  }
  owns(o: Phaser.GameObjects.GameObject) {
    return !!this.card?.owns(o)
  }
  get ready() {
    const { store } = this.session
    return !!store.doc.bench && store.now() >= store.doc.bench.readyAt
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
    this.card ??= new MachineCard(this.scene, (id) => this.start(id))
    this.card.show(machine, this.session.store.doc)
  }

  approach(walkTo: (x: number, y: number, arrived: () => void) => boolean, arrived: () => void) {
    const point = this.session.store.doc.layout.placed.find((p) => p.frame === WORKBENCH_FRAME)?.position
    if (point) walkTo(point.x, point.y, arrived)
  }

  collect() {
    const { bench } = this.session.store.doc
    if (!bench || !this.ready) return
    const from = this.space.toScreen(this.icon)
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

  update(hidden: boolean) {
    const { store } = this.session
    const image = this.image
    const job = store.doc.bench
    if (
      !image.active ||
      hidden ||
      !hasWorkbench(store.doc) ||
      (image.frame.name !== WORKBENCH_FRAME && image.frame.name !== WORKING)
    ) {
      this.bar.setVisible(false)
      this.icon.setVisible(false)
      return
    }
    const working = !!job && !this.ready
    const frame = working ? WORKING : WORKBENCH_FRAME
    if (image.frame.name !== frame) image.setFrame(frame)
    this.bar.setVisible(working)
    this.icon.setVisible(!!job && !working)
    if (!job) return
    const top = image.y - image.displayHeight * image.originY
    if (working) {
      this.bar.setPosition(image.x, top - 14).setProgress((store.now() - job.startedAt) / (job.readyAt - job.startedAt))
      return
    }
    if (this.sounded !== job.startedAt) {
      this.sounded = job.startedAt
      this.ui.audio.play(SOUND.buildDone)
      this.icon.setFrame(iconFrame(this.scene, job.machine))
    }
    const bounce = this.reduced ? 0 : Math.sin(this.scene.time.now / 170) * 4
    this.icon.setPosition(image.x, Math.round(top - 24 + bounce))
  }
}
