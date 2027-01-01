import {
  countOf,
  FARM_REFUSAL,
  madeFrom,
  PROCESSORS,
  processorOf,
  QUALITY_TIERS,
  type MapPiece,
  type ProcessorView,
  type Vec2,
} from '@ff2/shared'
import type Phaser from 'phaser'
import { PIECES_ATLAS_KEY } from '../constants/assets'
import { DEPTH } from '../constants/depth'
import { HUD_SCENE } from '../constants/entryArt'
import { ACTION, DOUBLE_TAP_MS } from '../constants/interaction'
import { PROCESSOR_LOOK, PROCESSOR_LOOP } from '../constants/processors'
import { BAG_FULL_NOTE } from '../constants/ui'
import { machineActions } from '../edit/machineActions'
import type { ActionBubbles } from '../interaction/ActionBubbles'
import type { BubbleOption, ChosenAction, Interactable } from '../interaction/Interactable'
import { addAtlasLoop } from '../world/atlasLoop'
import { DEFAULT_FLIGHT } from '../ui/kit/FlyingIcons'
import { FramedProgressBar } from '../ui/kit/FramedProgressBar'
import type { FarmSession } from './FarmSession'
import type { FarmUi } from './FarmUi'
import { comeOut } from './machineFeel'
import type { ScreenSpace } from './ScreenSpace'

type Image = Phaser.GameObjects.Image

function remaining(ms: number) {
  const minutes = Math.max(1, Math.ceil(ms / 60000))
  const hours = Math.floor(minutes / 60)
  return (
    (minutes === 1 || minutes === 60 ? 'Falta ' : 'Faltam ') +
    (hours ? hours + ' h' : '') +
    (minutes % 60 ? (hours ? ' ' : '') + (minutes % 60) + ' min' : '')
  )
}

/** One controller for all the placed machines that turn one thing into another, in the yard and in rooms. */
export class Processors {
  private bars = new Map<number, FramedProgressBar>()
  private sounded = new Map<number, number>()
  private lastTap?: { id: number; time: number }
  private selected?: Interactable
  private flights = new Map<number, () => void>()
  private readonly reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true

  constructor(
    private scene: Phaser.Scene,
    private session: FarmSession,
    private ui: FarmUi,
    private space: ScreenSpace,
    private bubbles: ActionBubbles,
    private approach: (tile: Vec2, run: () => void) => boolean,
    private imageOf: (id: number) => Image | undefined,
    /** The machines on the map on show. */
    private machinesHere: () => readonly ProcessorView[],
  ) {
    for (const { sound, comesOut } of Object.values(PROCESSOR_LOOK)) {
      ui.audio.load([sound])
      if (comesOut) addAtlasLoop(scene, PIECES_ATLAS_KEY, comesOut)
    }
    session.on('answered', (command, outcome) => {
      if (command.type !== 'pegarDaMaquina' && command.type !== 'porNaMaquina') return
      const fly = this.flights.get(command.placed)
      this.flights.delete(command.placed)
      if (!outcome.refusal) fly?.()
    })
  }

  show(piece: MapPiece, image: Image) {
    const { store } = this.session
    const id = piece.id
    const machine = processorOf(store.doc, id)
    if (!machine) return false
    const { frame, batch: job } = machine
    const target: Interactable = {
      target: `piece:${frame}`,
      anchor: { x: image.x, y: image.y - 24 },
      tile: piece.position,
      pieceId: id,
      actions: [ACTION.walk, ACTION.fillMachine, ACTION.move, ACTION.storeDecoration],
      outline: { images: [image] },
    }
    this.selected = target
    if (!job) {
      this.bubbles.show(
        target,
        {},
        { [ACTION.fillMachine]: { iconId: frame, caption: { text: PROCESSOR_LOOK[frame].verb } } },
      )
    } else if (store.now() < job.readyAt) {
      const text = remaining(job.readyAt - store.now())
      this.bubbles.showArc(target, [{ action: ACTION.fillMachine, iconId: frame, caption: { text } }])
    } else if (
      this.lastTap?.id === id &&
      this.scene.time.now - this.lastTap.time <= DOUBLE_TAP_MS &&
      this.bubbles.selectedPiece === id
    ) {
      this.lastTap = undefined
      this.bubbles.close()
      this.collect(id, piece.position)
    } else {
      this.lastTap = { id, time: this.scene.time.now }
      this.bubbles.showArc(target, [
        { action: ACTION.emptyMachine, iconId: madeFrom(job.itemId)!, caption: { text: 'Pegar' } },
      ])
    }
    return true
  }

  choose(choice: ChosenAction) {
    const id = choice.pieceId
    if (id === undefined || !this.selected || id !== this.selected.pieceId) return false
    if (choice.action === ACTION.emptyMachine) {
      this.collect(id, choice.tile)
      return true
    }
    if (choice.action !== ACTION.fillMachine) return false
    const { store } = this.session
    const machine = processorOf(store.doc, id)
    if (!machine) return true
    const look = PROCESSOR_LOOK[machine.frame]
    const { input } = choice
    if (input) {
      this.approach(choice.tile, () => {
        const image = this.imageOf(id)
        if (!image) return
        const { itemId, tier } = input
        const result = this.session.run({ type: 'porNaMaquina', placed: id, itemId, tier })
        if (result.refusal) return
        this.flights.set(id, () => {
          this.ui.audio.play(look.sound)
          if (!this.reduced && image.active)
            this.ui.flying.fly(
              itemId,
              this.ui.bag.buttonCentre(),
              () => this.space.topOf(image),
              1,
              () => {},
              { ...DEFAULT_FLIGHT, stars: tier },
            )
        })
      })
    } else if (machine.batch) {
      this.bubbles.show(
        { ...this.selected, actions: [ACTION.walk, ACTION.move, ACTION.storeDecoration] },
        {},
        machineActions(store.doc, id, store.now()),
      )
    } else {
      const options: BubbleOption[] = []
      for (const itemId of Object.keys(PROCESSORS[machine.frame].makes)) {
        for (let tier = 0; tier < QUALITY_TIERS; tier++) {
          const count = countOf(store.doc.inventory, itemId, tier)
          if (count)
            options.push({
              action: ACTION.fillMachine,
              iconId: itemId,
              count,
              input: { itemId, tier },
              caption: tier ? { text: '', stars: tier } : undefined,
            })
        }
      }
      if (options.length) this.bubbles.showArc(this.selected, options)
      else this.ui.toast.show(look.missing.text, look.missing.icon)
    }
    return true
  }

  private collect(id: number, tile: Vec2) {
    this.approach(tile, () => {
      const { frame, batch: job } = processorOf(this.session.store.doc, id) ?? {}
      const image = this.imageOf(id)
      if (!frame || !job || !image) return
      const { refusal } = this.session.run({ type: 'pegarDaMaquina', placed: id })
      if (refusal === FARM_REFUSAL.bagFull) this.ui.toast.show(BAG_FULL_NOTE.text, BAG_FULL_NOTE.icon)
      if (!refusal)
        this.flights.set(id, () => this.pop(image, PROCESSOR_LOOK[frame].comesOut, madeFrom(job.itemId)!, job.tier))
    })
  }

  private pop(image: Image, loop: string | undefined, item: string, tier: number) {
    const land = () => this.ui.bag.pulseButton(this.reduced)
    if (this.reduced || !image.active) return land()
    comeOut(this.scene, image, loop, () => {
      if (image.active)
        this.ui.flying.fly(item, this.space.topOf(image), () => this.ui.bag.buttonCentre(), 1, land, {
          ...DEFAULT_FLIGHT,
          stars: tier,
        })
    })
  }

  update() {
    const now = this.session.store.now()
    const machines = this.machinesHere()
    for (const [id, bar] of this.bars) {
      const job = machines.find((machine) => machine.id === id)?.batch
      if (!job || now >= job.readyAt) {
        bar.destroy()
        this.bars.delete(id)
      }
    }
    for (const p of machines) {
      const image = this.imageOf(p.id)
      if (!image?.active) continue
      const job = p.batch
      const look = PROCESSOR_LOOK[p.frame]
      const ready = job && now >= job.readyAt
      if (
        job &&
        this.bubbles.selectedPiece === p.id &&
        this.bubbles.shownOptions().length === 1 &&
        this.bubbles.shownOptions()[0]?.action === ACTION.fillMachine &&
        this.selected
      ) {
        if (ready)
          this.bubbles.showArc(this.selected, [
            { action: ACTION.emptyMachine, iconId: madeFrom(job.itemId)!, caption: { text: 'Pegar' } },
          ])
        else this.bubbles.setActionLocked(ACTION.fillMachine, false, remaining(job.readyAt - now))
      }
      const frame = !job
        ? p.frame
        : ready
          ? look.ready
          : this.reduced
            ? look.working
            : `${look.working} ${Math.floor(this.scene.time.now / PROCESSOR_LOOP.frameMs) % PROCESSOR_LOOP.frames}`
      if (image.frame.name !== frame) image.setFrame(frame)
      if (!job) {
        this.sounded.delete(p.id)
        continue
      }
      if (ready) {
        if (this.sounded.get(p.id) !== job.startedAt) {
          this.sounded.set(p.id, job.startedAt)
          this.ui.audio.play(look.sound)
        }
        continue
      }
      let bar = this.bars.get(p.id)
      if (!bar) {
        bar = new FramedProgressBar(this.scene, 0, 0, HUD_SCENE.progress, HUD_SCENE.progressFill).setDepth(
          DEPTH.names + 1,
        )
        this.bars.set(p.id, bar)
      }
      bar
        .setVisible(image.visible)
        .setPosition(image.x, image.y - image.displayHeight * image.originY - 14)
        .setProgress((now - job.startedAt) / (job.readyAt - job.startedAt))
    }
  }
}
