import { atDensity, FARM_REFUSAL, OVEN, recipeFor, type RepairsView, type OvenProduct } from '@ff2/shared'
import type Phaser from 'phaser'
import type { LevelLoop } from '../audio/GameAudio'
import { SOUND } from '../constants/audio'
import { DEPTH } from '../constants/depth'
import { ICONS_KEY } from '../constants/entry'
import { HUD_SCENE } from '../constants/entryArt'
import { ovenView } from '../ui/OvenBook'
import { DEFAULT_FLIGHT } from '../ui/kit/FlyingIcons'
import type { WorldLighting } from '../world/WorldLighting'
import type { OvenRecipe } from './ovenRecipes'
import { iconFrame } from '../ui/icons'
import { GATE_STALL } from '../constants/gateStall'
import { SignBalloon } from '../world/SignBalloon'
import { smallIcon } from '../world/smallIcon'
import { waitWords } from '../ui/duration'
import { FramedProgressBar } from '../ui/kit/FramedProgressBar'
import type { FarmSession } from './FarmSession'
import type { FarmUi } from './FarmUi'
import type { ScreenSpace } from './ScreenSpace'

const IDLE = 'forno_consertado'
const FLAMES = Array.from({ length: 8 }, (_, i) => 'forno_chama' + (i + 1))
const FLAME_MS = 95
// The 32px stall cloud has a flat paper centre around its 12px coin. Keep its edge and tail intact.
const CLOUD = GATE_STALL.balloon
const EMBLEM = { x: 16, y: 12, side: 12 }
const MOUTH = { x: atDensity(-10), y: atDensity(-9) }
const GLOW = [
  { kind: 'torch', ...MOUTH },
  { kind: 'lampGround', x: MOUTH.x, y: atDensity(1) },
] as const

export class Oven {
  private readonly bar: FramedProgressBar
  private readonly balloon: SignBalloon
  private meal?: Phaser.GameObjects.Image
  private shown?: OvenProduct
  private readonly reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true
  private extinguish?: () => void
  private crackle?: LevelLoop
  private pickup?: OvenProduct

  constructor(
    private scene: Phaser.Scene,
    private session: FarmSession,
    private ui: FarmUi,
    private space: ScreenSpace,
    private image: Phaser.GameObjects.Image,
    readonly pieceId: number,
    private lighting: WorldLighting,
    private visitorJob: () => RepairsView['oven'],
    private bagFull: () => void,
  ) {
    this.bar = new FramedProgressBar(scene, 0, 0, HUD_SCENE.progress, HUD_SCENE.progressFill)
      .setDepth(DEPTH.names + 1)
      .setVisible(false)
    this.balloon = new SignBalloon(scene, CLOUD.icon, this.reduced ? { ...CLOUD, bob: 0 } : CLOUD, () => ({
      x: Math.round(image.x),
      y: Math.round(image.y - image.displayHeight * image.originY) - atDensity(2),
    }))
    ui.audio.load([SOUND.oven])
    session.on('answered', (command, outcome) => {
      if (outcome.refusal) return
      if (command.type === 'assar') this.load(recipeFor(command.product)!, command.quality)
      if (command.type === 'retirarFornada' && this.pickup) {
        const land = () => {
          ui.bag.pulseButton(this.reduced)
          ui.audio.play(SOUND.toolTaken)
        }
        if (this.reduced) land()
        else ui.flying.fly(this.pickup, space.toScreen(this.balloon.centre), () => ui.bag.buttonCentre(), 1, land)
        this.pickup = undefined
      }
    })
  }

  get usable() {
    return this.session.canWork && this.image.name === IDLE
  }

  isReadyAt(x: number, y: number) {
    return this.usable && this.balloon.isUp && this.balloon.isAt(x, y, CLOUD.tapPadPx)
  }

  private readySign(product: OvenProduct | undefined, selected: boolean, hidden: boolean) {
    if (!product) {
      if (this.shown) this.balloon.lower(!hidden && !selected && !this.reduced)
      this.shown = undefined
      return
    }
    if (this.shown === product) {
      this.balloon.setHidden(selected)
      return
    }
    const texture = smallIcon(this.scene, product, GATE_STALL.goodsShrink, 'forno:')
    if (!this.meal) {
      const { scene } = this
      const frame = iconFrame(scene, CLOUD.icon)
      const { width, height } = scene.textures.getFrame(ICONS_KEY, frame)
      const { x, y, side } = EMBLEM
      const ink = scene.textures.getPixel(x, y - side / 2 - 1, ICONS_KEY, frame)!.color
      const paper = scene.add.rectangle(x - width * CLOUD.tip.x, y - height * CLOUD.tip.y, side, side, ink)
      this.meal = scene.add.image(paper.x, paper.y, texture)
      this.balloon.addContents([paper, this.meal])
    } else this.meal.setTexture(texture)
    this.shown = product
    this.balloon.raise(!this.reduced)
    this.balloon.setHidden(selected)
  }

  bubble() {
    const { store } = this.session
    const job = store.doc.oven
    const left = job ? job.readyAt - store.now() : 0
    return {
      iconId: job?.product ?? 'forno',
      caption: { text: !job ? 'Assar' : left > 0 ? waitWords(left) : 'Retirar' },
    }
  }

  use() {
    if (!this.usable) return
    const { store } = this.session
    const { oven } = store.doc
    if (oven) {
      if (store.now() < oven.readyAt) {
        this.ui.toast.showCooldown(recipeFor(oven.product)!.name, waitWords(oven.readyAt - store.now()), oven.product)
        return
      }
      const { refusal } = this.session.run({ type: 'retirarFornada' })
      if (refusal === FARM_REFUSAL.bagFull) this.bagFull()
      else if (!refusal) this.pickup = oven.product
      return
    }
    const { bag, audio, toast } = this.ui
    bag.open([
      ovenView(
        store.doc,
        ({ product, input }, quality) => {
          const { refusal } = this.session.run({ type: 'assar', product, quality })
          if (refusal) {
            audio.play(SOUND.denied)
            toast.show('Confira os ingredientes', input)
            bag.refresh()
          } else bag.close()
        },
        (text, icon) => toast.show(text, icon),
      ),
    ])
  }

  private load(recipe: OvenRecipe, quality: number) {
    const { bag, flying, audio } = this.ui
    const land = () => audio.play(SOUND.toolStowed)
    if (this.reduced) {
      land()
      return
    }
    const mouth = () => this.space.toScreen({ x: this.image.x + MOUTH.x, y: this.image.y + MOUTH.y })
    const look = { ...DEFAULT_FLIGHT, endScale: 0.5 }
    flying.fly(OVEN.fuel, bag.buttonCentre(), mouth, 1, land, look)
    flying.fly(recipe.input, bag.buttonCentre(), mouth, recipe.units, () => audio.play(SOUND.itemIn), {
      ...look,
      stars: quality,
      delayMs: 110,
    })
  }

  update(hidden: boolean, selectedPiece?: number) {
    const { image, session, scene } = this
    const job =
      hidden || !image.active || image.name !== IDLE
        ? undefined
        : session.canWork
          ? session.store.doc.oven
          : this.visitorJob()
    const now = session.store.now()
    const working = !!job && now < job.readyAt
    const top = image.y - image.displayHeight * image.originY
    this.bar.setVisible(working)
    this.readySign(working ? undefined : job?.product, selectedPiece === this.pieceId, hidden)
    let frame = IDLE
    if (job && working) {
      const elapsed = Math.max(0, now - job.startedAt)
      this.bar.setPosition(image.x, top - atDensity(7)).setProgress(elapsed / (job.readyAt - job.startedAt))
      frame = FLAMES[this.reduced ? 0 : Math.floor(elapsed / FLAME_MS) % FLAMES.length]!
      this.extinguish ??= this.lighting.carryLights(image, GLOW)
      this.crackle ??= this.ui.audio.levelLoop(SOUND.oven)
      const view = scene.cameras.main.worldView
      const distance = Math.hypot(image.x - view.centerX, image.y - view.centerY)
      this.crackle?.setLevel(Math.max(0, 1 - distance / atDensity(140)) * 0.28)
    } else {
      this.extinguish?.()
      this.extinguish = undefined
      this.crackle?.stop()
      this.crackle = undefined
    }
    if (image.active && image.name === IDLE && image.frame.name !== frame) image.setFrame(frame)
  }
}
