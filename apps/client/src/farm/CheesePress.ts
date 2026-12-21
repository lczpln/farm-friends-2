import {
  BARN_ITEM_ID,
  cheeseForMilk,
  countOf,
  FARM_REFUSAL,
  pressOf,
  QUALITY_TIERS,
  type MapPiece,
  type Vec2,
} from '@ff2/shared'
import type Phaser from 'phaser'
import { PIECES_ATLAS_KEY } from '../constants/assets'
import { DEPTH } from '../constants/depth'
import { HUD_SCENE } from '../constants/entryArt'
import { ACTION, DOUBLE_TAP_MS } from '../constants/interaction'
import { BAG_FULL_NOTE } from '../constants/ui'
import { machineActions } from '../edit/machineActions'
import type { ActionBubbles } from '../interaction/ActionBubbles'
import type { BubbleOption, ChosenAction, Interactable } from '../interaction/Interactable'
import { addAtlasLoop } from '../world/atlasLoop'
import { DEFAULT_FLIGHT } from '../ui/kit/FlyingIcons'
import { FramedProgressBar } from '../ui/kit/FramedProgressBar'
import type { FarmSession } from './FarmSession'
import type { FarmUi } from './FarmUi'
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

/** One controller for all placed presses, in the yard and in rooms. */
export class CheesePress {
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
  ) {
    ui.audio.load(['prensa'])
    addAtlasLoop(scene, PIECES_ATLAS_KEY, 'pilha_queijo-sai')
    session.on('answered', (command, outcome) => {
      if (command.type !== 'pegarQueijo' && command.type !== 'prensar') return
      const fly = this.flights.get(command.press)
      this.flights.delete(command.press)
      if (!outcome.refusal) fly?.()
    })
  }

  show(piece: MapPiece, image: Image) {
    const { store } = this.session
    const id = piece.id
    const job = pressOf(store.doc, id)?.press
    const target: Interactable = {
      target: 'piece:prensa',
      anchor: { x: image.x, y: image.y - 24 },
      tile: piece.position,
      pieceId: id,
      actions: [ACTION.walk, ACTION.press, ACTION.move, ACTION.storeDecoration],
      outline: { images: [image] },
    }
    this.selected = target
    if (!job) {
      this.bubbles.show(target, {}, { [ACTION.press]: { caption: { text: 'Prensar' } } })
    } else if (store.now() < job.readyAt) {
      const text = remaining(job.readyAt - store.now())
      this.bubbles.showArc(target, [{ action: ACTION.press, iconId: 'prensa', caption: { text } }])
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
        { action: ACTION.takeCheese, iconId: cheeseForMilk(job.milk), caption: { text: 'Pegar' } },
      ])
    }
    return true
  }

  choose(choice: ChosenAction) {
    const id = choice.pieceId
    if (id === undefined || !this.selected || id !== this.selected.pieceId) return false
    if (choice.action === ACTION.takeCheese) {
      this.collect(id, choice.tile)
      return true
    }
    if (choice.action !== ACTION.press) return false
    const { store } = this.session
    const bucket = choice.milk
    if (bucket) {
      this.approach(choice.tile, () => {
        const image = this.imageOf(id)
        if (!image) return
        const { itemId, tier } = bucket
        const result = this.session.run({ type: 'prensar', press: id, milk: itemId, tier })
        if (result.refusal) return
        this.flights.set(id, () => {
          this.ui.audio.play('prensa')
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
    } else if (pressOf(store.doc, id)?.press) {
      this.bubbles.show(
        { ...this.selected, actions: [ACTION.walk, ACTION.move, ACTION.storeDecoration] },
        {},
        machineActions(store.doc, id, store.now()),
      )
    } else {
      const options: BubbleOption[] = []
      for (const itemId of [BARN_ITEM_ID.leiteVaca, BARN_ITEM_ID.leiteCabra]) {
        for (let tier = 0; tier < QUALITY_TIERS; tier++) {
          const count = countOf(store.doc.inventory, itemId, tier)
          if (count)
            options.push({
              action: ACTION.press,
              iconId: itemId,
              count,
              milk: { itemId, tier },
              caption: tier ? { text: '', stars: tier } : undefined,
            })
        }
      }
      if (options.length) this.bubbles.showArc(this.selected, options)
      else this.ui.toast.show('Falta leite na bolsa', BARN_ITEM_ID.leiteVaca)
    }
    return true
  }

  private collect(id: number, tile: Vec2) {
    this.approach(tile, () => {
      const job = pressOf(this.session.store.doc, id)?.press
      const image = this.imageOf(id)
      if (!job || !image) return
      const { refusal } = this.session.run({ type: 'pegarQueijo', press: id })
      if (refusal === FARM_REFUSAL.bagFull) this.ui.toast.show(BAG_FULL_NOTE.text, BAG_FULL_NOTE.icon)
      if (!refusal) this.flights.set(id, () => this.pop(image, cheeseForMilk(job.milk), job.tier))
    })
  }

  private pop(image: Image, item: string, tier: number) {
    const land = () => this.ui.bag.pulseButton(this.reduced)
    if (this.reduced || !image.active) return land()
    const pop = this.scene.add
      .sprite(image.x, image.y, PIECES_ATLAS_KEY, 'pilha_queijo-sai 0')
      .setScale(image.scaleX)
      .setDepth(DEPTH.names + 1)
    pop.once('animationcomplete', () => {
      pop.destroy()
      if (image.active)
        this.ui.flying.fly(item, this.space.topOf(image), () => this.ui.bag.buttonCentre(), 1, land, {
          ...DEFAULT_FLIGHT,
          stars: tier,
        })
    })
    pop.play('pilha_queijo-sai')
  }

  update() {
    const { store, canWork } = this.session
    if (!canWork) return
    const now = store.now()
    for (const [id, bar] of this.bars) {
      const job = pressOf(store.doc, id)?.press
      if (!job || now >= job.readyAt) {
        bar.destroy()
        this.bars.delete(id)
      }
    }
    for (const p of store.doc.layout.placed) {
      if (p.frame !== 'prensa' || p.map !== store.doc.location.mapId) continue
      const image = this.imageOf(p.id)
      if (!image?.active) continue
      const job = p.press
      const ready = job && now >= job.readyAt
      if (
        job &&
        this.bubbles.selectedPiece === p.id &&
        this.bubbles.shownOptions().length === 1 &&
        this.bubbles.shownOptions()[0]?.action === ACTION.press &&
        this.selected
      ) {
        if (ready)
          this.bubbles.showArc(this.selected, [
            { action: ACTION.takeCheese, iconId: cheeseForMilk(job.milk), caption: { text: 'Pegar' } },
          ])
        else this.bubbles.setActionLocked(ACTION.press, false, remaining(job.readyAt - now))
      }
      const frame = !job
        ? 'prensa'
        : ready
          ? 'prensa_ready'
          : this.reduced
            ? 'prensa_pressing'
            : 'prensa_pressing ' + (Math.floor(this.scene.time.now / 200) % 4)
      if (image.frame.name !== frame) image.setFrame(frame)
      if (!job) {
        this.sounded.delete(p.id)
        continue
      }
      if (ready) {
        if (this.sounded.get(p.id) !== job.startedAt) {
          this.sounded.set(p.id, job.startedAt)
          this.ui.audio.play('prensa')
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
