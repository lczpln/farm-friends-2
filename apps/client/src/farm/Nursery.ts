import type { BagView } from '../ui/BagPanel'
import {
  atDensity,
  FARM_REFUSAL,
  treeForSapling,
  treeForFruit,
  checkNursery,
  NURSERY_BATCH_MS,
  HOUR_MS,
  type RepairsView,
} from '@ff2/shared'
import type Phaser from 'phaser'
import { SOUND } from '../constants/audio'
import { DEPTH } from '../constants/depth'
import { ICONS_KEY } from '../constants/entry'
import { PIECES_ATLAS_KEY } from '../constants/assets'
import { HUD_SCENE } from '../constants/entryArt'
import { iconFrame } from '../ui/icons'
import { GATE_STALL } from '../constants/gateStall'
import { SignBalloon } from '../world/SignBalloon'
import { smallIcon } from '../world/smallIcon'
import { waitWords, DURATION_ICON } from '../ui/duration'
import { FramedProgressBar } from '../ui/kit/FramedProgressBar'
import type { FarmSession } from './FarmSession'
import type { FarmUi } from './FarmUi'
import type { ScreenSpace } from './ScreenSpace'
import { nurseryBird } from './nurseryBird'

const CLOUD = GATE_STALL.balloon
export class Nursery {
  private readonly bar: FramedProgressBar
  private readonly balloon: SignBalloon
  private readonly birds: Phaser.GameObjects.Image[]
  private readonly reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true

  constructor(
    scene: Phaser.Scene,
    private session: FarmSession,
    private ui: FarmUi,
    space: ScreenSpace,
    private image: Phaser.GameObjects.Image,
    readonly pieceId: number,
    private visitorJob: () => RepairsView['nursery'],
    private bagFull: () => void,
  ) {
    this.bar = new FramedProgressBar(scene, 0, 0, HUD_SCENE.progress, HUD_SCENE.progressFill)
      .setDepth(DEPTH.names + 1)
      .setVisible(false)
    this.birds = [0, 1].map(() => scene.add.image(0, 0, PIECES_ATLAS_KEY, 'viveiro-passaro-pousado').setVisible(false))
    this.balloon = new SignBalloon(scene, CLOUD.icon, this.reduced ? { ...CLOUD, bob: 0 } : CLOUD, () => ({
      x: Math.round(image.x),
      y: Math.round(image.y - image.displayHeight * image.originY) - atDensity(2),
    }))
    // Cover the coin in the same paper cloud as the oven.
    const frame = iconFrame(scene, CLOUD.icon)
    const { width, height } = scene.textures.getFrame(ICONS_KEY, frame)
    const ink = scene.textures.getPixel(16, 5, ICONS_KEY, frame)!.color
    const paper = scene.add.rectangle(16 - width * CLOUD.tip.x, 12 - height * CLOUD.tip.y, 12, 12, ink)
    const texture = smallIcon(scene, 'muda-arvore', GATE_STALL.goodsShrink, 'viveiro:')
    this.balloon.addContents([paper, scene.add.image(paper.x, paper.y, texture)])
    session.on('answered', (command, outcome) => {
      if (outcome.refusal) return
      if (command.type === 'fazerMuda') {
        const land = () => ui.audio.play(SOUND.toolStowed)
        if (this.reduced) land()
        else ui.flying.fly(command.fruit, ui.bag.buttonCentre(), () => space.toScreen(image), 1, land)
      }
      if (command.type === 'pegarMuda') {
        const land = () => {
          ui.bag.pulseButton(this.reduced)
          ui.audio.play(SOUND.toolTaken)
        }
        if (this.reduced) land()
        else ui.flying.fly(command.sapling, space.toScreen(this.balloon.centre), () => ui.bag.buttonCentre(), 1, land)
      }
    })
  }
  get usable() {
    return this.session.canWork && this.image.name === 'viveiro_consertado'
  }
  isReadyAt(x: number, y: number) {
    return this.usable && this.balloon.isUp && this.balloon.isAt(x, y, CLOUD.tapPadPx)
  }
  bubble() {
    const { store } = this.session
    const job = store.doc.nursery
    const left = job ? job.readyAt - store.now() : 0
    return {
      iconId: job?.sapling ?? 'viveiro',
      caption: { text: !job ? 'Fazer muda' : left > 0 ? waitWords(left) : 'Retirar' },
    }
  }
  use() {
    if (!this.usable) return
    const { store } = this.session
    const job = store.doc.nursery
    if (job && store.now() < job.readyAt) {
      this.ui.toast.showCooldown(
        'Muda de ' + treeForSapling(job.sapling)!.tree,
        waitWords(job.readyAt - store.now()),
        job.sapling,
      )
      return
    }
    if (!job) {
      this.ui.bag.open([this.recipeView()])
      return
    }
    const { refusal } = this.session.run({ type: 'pegarMuda', sapling: job.sapling })
    if (refusal === FARM_REFUSAL.bagFull) this.bagFull()
  }
  private recipeView(): BagView {
    const { store } = this.session
    const { bag, toast, audio } = this.ui
    return {
      shop: true,
      title: () => 'Viveiro',
      tabIcon: 'viveiro',
      heading: 'Frutas na Bolsa',
      emptyTitle: 'Compre mudas na feira',
      entries: () =>
        store.doc.inventory
          .filter((i) => treeForFruit(i.itemId))
          .sort((a, b) => a.quality - b.quality)
          .map((i) => ({ ...i, label: String(i.qty), previewFrame: treeForFruit(i.itemId)!.tree })),
      firstPick: () => 0,
      dealOf: () => ({ kind: 'note', words: '' }),
      nameOf: (e) => 'Muda de ' + treeForFruit(e.itemId)!.tree,
      detailsOf: ({ itemId }) => {
        const t = treeForFruit(itemId)!
        return [
          [{ icon: itemId }, '1 ' + t.name.toLowerCase()],
          [{ icon: DURATION_ICON }, NURSERY_BATCH_MS / HOUR_MS + ' h'],
        ]
      },
      actionOf: ({ itemId, quality }) => {
        const refusal = checkNursery({ doc: store.doc, now: store.now() }, itemId, quality)
        if (refusal)
          return {
            label: 'Indisponível',
            disabled: true,
            locked: true,
            onDisabled: () => audio.play(SOUND.denied),
          }
        return {
          label: 'Preparar muda',
          run: () => {
            const result = this.session.run({ type: 'fazerMuda', fruit: itemId, quality })
            if (!result.refusal) bag.close()
            else {
              toast.show('Confira a fruta na Bolsa', itemId)
              bag.refresh()
            }
          },
        }
      },
    }
  }
  update(hidden: boolean, selectedPiece?: number) {
    const { image, session } = this
    const job =
      hidden || !image.active || image.name !== 'viveiro_consertado'
        ? undefined
        : session.canWork
          ? session.store.doc.nursery
          : this.visitorJob()
    const now = session.store.now()
    const working = !!job && now < job.readyAt
    const ready = !!job && !working
    const selected = selectedPiece === this.pieceId
    if (ready && !this.balloon.isUp) this.balloon.raise(!this.reduced)
    if (!ready && this.balloon.isUp) this.balloon.lower(!hidden && !selected && !this.reduced)
    this.balloon.setHidden(hidden || selected)
    this.bar.setVisible(working)
    this.birds.forEach((b) => b.setVisible(working))
    if (!job || !working) return
    const elapsed = Math.max(0, now - job.startedAt)
    this.bar
      .setPosition(image.x, image.y - image.displayHeight * image.originY - atDensity(7))
      .setProgress(elapsed / (job.readyAt - job.startedAt))
    this.birds.forEach((bird, i) => {
      const pose = nurseryBird(elapsed, i === 1, this.reduced)
      bird
        .setFrame(pose.frame)
        .setFlipX(pose.flipX)
        .setDepth(image.depth + 1)
        .setPosition(
          Math.round(image.x + atDensity((i ? 24 : -24) + pose.x)),
          Math.round(image.y + atDensity(7 + pose.y)),
        )
    })
  }
}
