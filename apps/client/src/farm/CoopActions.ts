import {
  countOf,
  MILK_ITEM_OF,
  PIECE_REACH_TILES,
  SILO_CAPACITY,
  RACAO_PER_CAPIM,
  RACAO_PER_MILHO,
  type Vec2,
  type MapPiece,
  type UsePlace,
} from '@ff2/shared'
import type Phaser from 'phaser'
import { BarnRoom } from './BarnRoom'
import { MILK_MS, MILK_JETS_MS } from '../constants/barn'
import { CHARACTER_CYCLE } from '../constants/character'
import { SOUND } from '../constants/audio'
import { GRIND_MS, GRIND_TURNS, HEN_SOUNDS } from '../constants/coop'
import { WORK_LOOK } from '../constants/effects'
import { ACTION } from '../constants/interaction'
import type { Player } from '../entities/Player'
import type { ActionBubbles } from '../interaction/ActionBubbles'
import type { ChosenAction, Interactable } from '../interaction/Interactable'
import { CoopRoom, type Station } from './CoopRoom'
import { DEFAULT_FLIGHT } from '../ui/kit/FlyingIcons'
import type { FarmSession } from './FarmSession'
import type { FarmUi } from './FarmUi'
import type { ScreenSpace } from './ScreenSpace'
import type { WorkEffects } from './WorkEffects'

type Mill = { piece: MapPiece; image: Phaser.GameObjects.Image }
type Ingredient = 'milho' | 'capim'
const ingredients = ['milho', 'capim'] as const

export class CoopActions {
  room?: CoopRoom | BarnRoom
  stealMilk?: (stall: number) => void
  stealEgg?: (nest: number) => void
  milking = false
  private held?: Ingredient | 'racao'
  private marked = new Map<number, Station>()
  private working = false
  private grinding = false
  private lastNest?: { index: number; time: number }
  private selected?: Station
  private mill?: Mill
  private silo?: MapPiece
  private drawing = false
  private previous?: Vec2
  private generation = 0
  constructor(
    private scene: Phaser.Scene,
    private session: FarmSession,
    private ui: FarmUi,
    private effects: WorkEffects,
    private space: ScreenSpace,
    private bubbles: ActionBubbles,
    private player: Player,
    private walk: (x: number, y: number, arrive: () => void) => boolean,
    private walkBeside: (place: UsePlace, use: () => void) => boolean,
  ) {
    ui.audio.load(HEN_SOUNDS)
  }
  putAway() {
    this.ui.chip.putAway()
  }
  get painting() {
    return this.held === 'racao'
  }
  get holding() {
    return !!this.held
  }
  clear() {
    this.previous = undefined
    this.generation++
    this.held = undefined
    this.marked.clear()
    this.drawing = false
    this.working = false
  }
  private showChip() {
    if (!this.held) return
    const count = this.count(this.held)
    this.ui.chip.show({ iconId: this.held, count })
    if (count) return
    this.held = undefined
    this.ui.chip.runOut({ gone: () => this.ui.audio.play(SOUND.toolStowed) })
  }
  private count(item: string) {
    return countOf(this.session.store.doc.inventory, item)
  }
  approach(tile: Vec2, run: () => void, approach?: Vec2) {
    const generation = this.generation
    const perform = () => {
      if (generation !== this.generation) return
      this.player.face(tile.x, tile.y)
      this.session.reportPosition(this.player.position, this.player.facing, false)
      run()
    }
    if (approach ? this.distance(approach) <= 0.15 : this.distance(tile) <= PIECE_REACH_TILES - 0.25) {
      perform()
      return true
    }
    return approach ? this.walk(approach.x, approach.y, perform) : this.walkBeside({ position: tile }, perform)
  }
  private distance(tile: Vec2) {
    const p = this.player.position
    return Math.hypot(tile.x - p.x, tile.y - p.y)
  }
  private animal(index: number) {
    return this.session.store.doc.barn.animals.find((a) => a.stall === index)
  }
  private occupant(index: number) {
    return this.room instanceof BarnRoom ? this.animal(index) : this.session.store.doc.coop.hens[index]
  }
  private mark(s: Station) {
    const hen = this.occupant(s.index)
    if (s.kind === 'feeder' && hen && !hen.slot && this.marked.size < this.count('racao')) this.marked.set(s.index, s)
  }
  drag(x: number, y: number, scale: number) {
    // A fast finger can cross several slots between two input events.
    const from = this.previous ?? { x, y }
    const steps = Math.max(1, Math.ceil(Math.hypot(x - from.x, y - from.y) / 6))
    for (let i = 1; i <= steps; i++) {
      const s = this.room?.hit(from.x + ((x - from.x) * i) / steps, from.y + ((y - from.y) * i) / steps, scale)
      if (s) this.mark(s)
    }
    this.previous = { x, y }
    this.drawing = true
  }
  release() {
    this.previous = undefined
    if (this.drawing) {
      this.drawing = false
      this.next()
    }
  }
  private next() {
    if (this.working || !this.painting || this.drawing) return
    const s = [...this.marked.values()].sort((a, b) => this.distance(a.tile) - this.distance(b.tile))[0]
    if (!s) return
    const generation = this.generation
    this.working = true
    const finish = () => {
      if (generation !== this.generation) return
      this.marked.delete(s.index)
      this.working = false
      this.showChip()
      this.next()
    }
    if (
      !this.approach(
        s.tile,
        () => {
          if (generation !== this.generation) return
          const look = WORK_LOOK.plant!,
            arc = look.arc!
          this.player.startWork(look.cycle)
          this.scene.time.delayedCall(140, () => {
            const hand = this.player.pointOf(arc.from) ?? {
              x: this.player.sprite.x,
              y: this.player.sprite.y - 20,
              front: true,
            }
            this.player.endWork()
            if (generation !== this.generation) return
            this.effects.throwOnto(
              { ...arc, flightMs: 230, lift: 26 },
              look.effect,
              hand,
              this.player.sprite.depth,
              s.tile.x - 0.5,
              s.tile.y - 0.5,
              this.room instanceof BarnRoom ? this.room.trough(s.index) : s.image,
            )
            this.scene.time.delayedCall(230, () => {
              if (generation !== this.generation) return
              const hen = this.occupant(s.index)
              if (
                hen &&
                !hen.slot &&
                !this.session.run({ type: 'alimentar', target: 'stall' in hen ? { barn: hen.id } : { coop: hen.id } })
                  .refusal
              )
                this.room?.feed(s.index)
              finish()
            })
          })
        },
        this.room instanceof BarnRoom ? this.room.stalls[s.index]?.approach : undefined,
      )
    )
      finish()
  }
  station(s: Station) {
    if (!this.session.canWork) {
      if (s.kind === 'animal' && this.room instanceof BarnRoom) {
        const kind = this.room.readyMilk(s.index)
        const sprite = this.room.stalls[s.index]?.animal
        if (!kind || !sprite) return
        this.selected = s
        this.bubbles.showArc(
          {
            target: 'piece:animal',
            anchor: { x: sprite.x, y: sprite.y - sprite.displayHeight * 0.7 },
            tile: s.tile,
            actions: [],
            outline: { images: [sprite] },
          },
          [{ action: ACTION.milk, iconId: MILK_ITEM_OF[kind], caption: { text: 'Ordenhar' } }],
        )
      }
      if (s.kind === 'nest' && this.room instanceof CoopRoom && this.room.hasEgg(s.index)) {
        this.selected = s
        this.bubbles.show({
          target: 'piece:nest',
          anchor: { x: s.image.x, y: s.image.y },
          tile: s.tile,
          actions: [ACTION.steal],
          outline: { images: [s.image] },
        })
      }
      return
    }
    const hen = this.occupant(s.index)
    if (!hen) return
    this.selected = s
    const animal = s.kind === 'animal' && this.room instanceof BarnRoom ? this.room.stalls[s.index]?.animal : undefined
    const target: Interactable = {
      target: 'piece:' + s.kind,
      anchor: animal
        ? { x: animal.x, y: animal.y - animal.displayHeight * 0.7 }
        : this.room instanceof BarnRoom
          ? this.room.trough(s.index)
          : { x: s.image.x, y: s.image.y },
      tile: s.tile,
      actions: [],
      outline: { images: [animal ?? s.image] },
    }
    if (s.kind === 'animal' && 'milk' in hen) {
      if (hen.milk === null || this.working || this.milking) return
      if (this.painting) {
        this.clear()
        this.putAway()
      }
      if (this.lastNest?.index === s.index && this.scene.time.now - this.lastNest.time < 420) {
        this.bubbles.close()
        this.milk(s)
        return
      }
      this.lastNest = { index: s.index, time: this.scene.time.now }
      this.bubbles.showArc(target, [
        { action: ACTION.milk, iconId: MILK_ITEM_OF[hen.kind], caption: { text: 'Ordenhar' } },
      ])
      return
    }
    if (s.kind === 'nest' && 'nest' in hen) {
      if (hen.nest === null) return
      if (this.lastNest?.index === s.index && this.scene.time.now - this.lastNest.time < 420) {
        this.bubbles.close()
        this.egg(s)
        return
      }
      this.lastNest = { index: s.index, time: this.scene.time.now }
      this.bubbles.show({ ...target, actions: [ACTION.egg] })
      return
    }
    if (this.painting) {
      this.mark(s)
      this.next()
      return
    }
    const count = this.count('racao')
    const raw = ingredients.filter((i) => this.count(i))
    this.bubbles.showArc(
      target,
      !count && raw.length
        ? raw.map((item) => ({
            action: ACTION.feed,
            iconId: item,
            count: this.count(item),
            empty: true,
            caption: { text: 'Moer primeiro' },
          }))
        : [
            {
              action: ACTION.feed,
              iconId: 'racao',
              count,
              empty: !!hen.slot || !count,
              caption: { text: hen.slot ? 'Cheio' : 'Alimentar' },
            },
          ],
    )
  }
  private milk(s: Station) {
    this.lastNest = undefined
    const room = this.room
    if (!(room instanceof BarnRoom) || this.milking) return
    const stall = room.stalls[s.index]!
    if (!this.session.canWork) {
      this.approach(stall.position, () => this.stealMilk?.(s.index), stall.approach)
      return
    }
    this.approach(
      stall.position,
      () => {
        const animal = this.animal(s.index)
        if (!animal || animal.milk === null || this.milking) return
        const stars = animal.milk
        this.milking = true
        room.milk(s.index)
        this.player.startWork(CHARACTER_CYCLE.milk)
        MILK_JETS_MS.forEach((ms, i) =>
          this.scene.time.delayedCall(ms, () => this.ui.audio.play('ordenhar_' + (i + 1))),
        )
        this.scene.time.delayedCall(MILK_MS, () => {
          this.player.endWork()
          this.milking = false
          if (this.session.run({ type: 'ordenhar', animal: animal.id }).refusal) {
            this.ui.toast.show('Bolsa cheia')
            return
          }
          this.ui.flying.fly(
            MILK_ITEM_OF[animal.kind],
            this.space.toScreen(stall.image),
            () => this.ui.bag.buttonCentre(),
            1,
            () => this.ui.bag.pulseButton(false),
            { ...DEFAULT_FLIGHT, stars },
          )
        })
      },
      stall.approach,
    )
  }
  private egg(s: Station) {
    this.lastNest = undefined
    this.approach(s.tile, () => {
      const hen = this.session.store.doc.coop.hens[s.index]
      if (!hen || hen.nest === null) return
      const stars = hen.nest
      if (this.session.run({ type: 'pegarOvo', hen: hen.id }).refusal) {
        this.ui.toast.show('Bolsa cheia')
        return
      }
      this.ui.audio.play('ovo_pegar')
      this.ui.flying.fly(
        'ovo',
        this.space.toScreen(s.image),
        () => this.ui.bag.buttonCentre(),
        1,
        () => this.ui.bag.pulseButton(false),
        { ...DEFAULT_FLIGHT, stars },
      )
    })
  }
  showMill(mill: Mill, target: Interactable) {
    this.mill = mill
    if (this.held && this.held !== 'racao') {
      this.grind(mill, this.held)
      return
    }
    this.bubbles.showArc(target, [
      ...ingredients.map((item) => ({
        action: ACTION.grind,
        seedId: item,
        iconId: item,
        count: this.count(item),
        empty: !this.count(item) || this.grinding,
        caption: { text: 'Moer' },
      })),
      { action: ACTION.move, iconId: 'mover' },
      { action: ACTION.storeDecoration, iconId: 'guardar' },
    ])
  }
  showSilo(piece: MapPiece, image: Phaser.GameObjects.Image) {
    this.silo = piece
    const amount = this.session.store.doc.coop.silo.portions
    this.bubbles.show(
      {
        target: 'piece:silo',
        tile: piece.position,
        anchor: { x: image.x, y: image.y - 35 },
        actions: [ACTION.silo, ACTION.move],
        pieceId: piece.id,
        outline: { images: [image] },
      },
      {},
      {
        [ACTION.silo]: {
          empty: !this.count('racao') || amount >= SILO_CAPACITY,
          caption: { text: amount + '/' + SILO_CAPACITY },
        },
      },
    )
  }
  choose(choice: ChosenAction) {
    if (
      choice.action === ACTION.steal &&
      choice.target === 'piece:nest' &&
      this.selected?.kind === 'nest' &&
      this.room instanceof CoopRoom
    ) {
      const nest = this.selected
      this.approach(nest.tile, () => this.stealEgg?.(nest.index))
    } else if (choice.action === ACTION.milk && this.selected) this.milk(this.selected)
    else if (choice.action === ACTION.egg && this.selected) this.egg(this.selected)
    else if (choice.action === ACTION.feed && this.selected) {
      this.held = 'racao'
      this.showChip()
      this.mark(this.selected)
      this.next()
    } else if (
      choice.action === ACTION.grind &&
      this.mill &&
      (choice.seedId === 'milho' || choice.seedId === 'capim')
    ) {
      this.held = choice.seedId
      this.showChip()
      this.grind(this.mill, choice.seedId)
    } else if (choice.action === ACTION.silo && this.silo)
      this.approach(this.silo.position, () => {
        const portions = Math.min(this.count('racao'), SILO_CAPACITY)
        if (portions && !this.session.run({ type: 'guardarNoSilo', portions }).refusal)
          this.ui.toast.show('Ração guardada', 'racao')
      })
    else return false
    return true
  }
  private grind({ piece, image }: Mill, item: Ingredient) {
    if (this.grinding) return
    this.approach(piece.position, () => {
      if (this.grinding) return
      if (this.session.run({ type: 'moer', placed: piece.id, item }).refusal) {
        this.ui.toast.show('Não foi possível moer')
        return
      }
      this.showChip()
      this.grinding = true
      this.ui.audio.play('moedor')
      const from = this.space.toScreen(image)
      this.scene.tweens.addCounter({
        from: 0,
        to: GRIND_TURNS * 4,
        duration: GRIND_MS,
        onUpdate: (t) => {
          if (image.active) image.setFrame('moedor_girar ' + (Math.floor(t.getValue() ?? 0) % 4))
        },
        onComplete: () => {
          this.grinding = false
          if (!image.active) return
          image.setFrame('moedor')
          this.ui.labels.rise('+' + (item === 'milho' ? RACAO_PER_MILHO : RACAO_PER_CAPIM), from)
          this.ui.flying.fly(
            'racao',
            from,
            () => this.ui.bag.buttonCentre(),
            1,
            () => this.ui.bag.pulseButton(false),
          )
        },
      })
    })
  }
}
