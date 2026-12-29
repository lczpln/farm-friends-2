import {
  BODY_DEED,
  CELL_DEED,
  THING_DEED,
  tileToWorld,
  vec2,
  isDish,
  type AreaCell,
  type BodyDeed,
  type CellDeed,
  type DoneBy,
  type ThingDeed,
} from '@ff2/shared'
import type Phaser from 'phaser'
import type { GameAudio } from '../audio/GameAudio'
import { SOUND } from '../constants/audio'
import { MILK_JET_SOUNDS, MILK_JETS_MS } from '../constants/barn'
import { CHEST } from '../constants/chest'
import { FEED_THROW } from '../constants/coop'
import { OTHERS_AT_WORK } from '../constants/deeds'
import { WORK_LOOK } from '../constants/effects'
import { ACTION } from '../constants/interaction'
import { biteSoundOf, MEAL_SHOW } from '../constants/meals'
import { BarnRoom } from './BarnRoom'
import type { CoopRoom } from './CoopRoom'
import { EatenDish } from './EatenDish'
import { popCheese, splashWell, turnMill } from './machineFeel'
import type { OthersDeeds } from './OthersDeeds'
import type { Blow } from './TreeChop'
import type { WorkEffects } from './WorkEffects'

export interface OthersOnFarmParts {
  scene: Phaser.Scene
  deeds: OthersDeeds
  effects: WorkEffects
  audio: GameAudio
  /** The crop on a cell jumps as it is pulled, where the plots on show are drawn. */
  popCrop: (cell: AreaCell) => void
  /** The plots as the room has them now. */
  refreshPlots: () => void
  /** The coop or the barn, while inside it. */
  animals: () => CoopRoom | BarnRoom | undefined
  /** A piece's picture, in the yard or in the building on show. */
  imageOf: (pieceId: number) => Phaser.GameObjects.Image | undefined
}

/**
 * What a farm's visitor sees of its owner at work on the plots, with the animals and at the machines (Lucas 2026-12-26).
 * Trees, rocks and weeds are FarmClearing's.
 */
export class OthersOnFarm {
  /** The lids held open, by the chest's id. */
  private readonly lids = new Map<number, Phaser.Time.TimerEvent>()

  constructor(private readonly parts: OthersOnFarmParts) {
    const { deeds, refreshPlots, popCrop, scene, audio } = parts
    const changesPlots = ({ action, cells, itemId, at, sessionId }: CellDeed & DoneBy) => {
      if (action === CELL_DEED.harvest) cells.forEach(popCrop)
      if (itemId) deeds.picksUp(sessionId, itemId, tileToWorld(at.x, at.y, vec2()), OTHERS_AT_WORK.smallItemScale)
      refreshPlots()
    }
    for (const action of [CELL_DEED.till, CELL_DEED.water, CELL_DEED.plant, CELL_DEED.harvest])
      deeds.changes(action, changesPlots)
    deeds.changes(THING_DEED.refill, (deed, blow) => this.canFilled(deed, blow))
    deeds.begins(THING_DEED.feed, (deed) => {
      scene.time.delayedCall(FEED_THROW.afterMs, () => this.feedThrown(deed))
    })
    deeds.changes(THING_DEED.feed, ({ pieceId }) => parts.animals()?.feed(pieceId))
    deeds.begins(THING_DEED.milk, (deed, loudness) => this.milking(deed, loudness))
    deeds.changes(THING_DEED.milk, (deed) => this.taken(deed))
    deeds.changes(THING_DEED.takeEgg, (deed) => this.taken(deed))
    deeds.changes(THING_DEED.grind, ({ pieceId }) => {
      const mill = parts.imageOf(pieceId)
      if (mill) turnMill(scene, mill, () => {})
    })
    for (const action of [THING_DEED.press, THING_DEED.sowNursery, THING_DEED.millCorn, THING_DEED.bake])
      deeds.changes(action, ({ sessionId, pieceId, itemId }) => {
        const machine = parts.imageOf(pieceId)
        if (machine && itemId) deeds.putsIn(sessionId, itemId, machine.getCenter())
      })
    for (const action of [THING_DEED.takeSapling, THING_DEED.takeFlour, THING_DEED.takeBatch])
      deeds.changes(action, (deed) => this.taken(deed))
    deeds.changes(THING_DEED.takeCheese, (deed) => {
      const press = parts.imageOf(deed.pieceId)
      if (press) popCheese(scene, press, () => this.taken(deed))
    })
    deeds.begins(BODY_DEED.eat, (deed, loudness) => this.eats(deed, loudness))
    deeds.changes(BODY_DEED.eat, ({ itemId }, { loudness }) => {
      if (loudness > 0 && isDish(itemId)) audio.play(biteSoundOf(itemId), undefined, loudness)
    })
    deeds.shows(THING_DEED.useChest, (deed, blow) => this.chestUsed(deed, blow))
  }

  private eats({ sessionId, itemId }: BodyDeed & DoneBy, loudness: number): void {
    const { scene, deeds, audio } = this.parts
    const figure = deeds.figureOf(sessionId)
    if (!figure || figure.gone || !isDish(itemId)) return
    new EatenDish(
      scene,
      {
        sprite: figure.sprite,
        pointOf: (name) => figure.pointOf(name),
        pointOfCycle: (cycle, index, name) => figure.pointOfCycle(cycle, index, name),
        isEating: () => !figure.gone && figure.isSwinging,
      },
      itemId,
    )
    if (loudness > 0) scene.time.delayedCall(MEAL_SHOW.tossMs, () => audio.play(SOUND.toolTaken, undefined, loudness))
  }

  private canFilled({ pieceId, at }: ThingDeed, { foot, loudness }: Blow): void {
    const { scene, effects, audio, imageOf } = this.parts
    splashWell(scene, effects, imageOf(pieceId), at, foot)
    if (loudness > 0) audio.play(SOUND.drawWater, undefined, loudness)
  }

  private feedThrown({ sessionId, pieceId, at }: ThingDeed & DoneBy): void {
    const { deeds, effects } = this.parts
    const figure = deeds.figureOf(sessionId)
    const trough = this.placeOf(pieceId, 'feeder')
    const { arc, effect } = WORK_LOOK[ACTION.plant]!
    if (!figure || figure.gone || !trough || !arc) return
    const { flightMs, lift } = FEED_THROW
    const hand = figure.pointOf(arc.from)
    effects.throwOnto({ ...arc, flightMs, lift }, effect, hand, figure.sprite.depth, at.x, at.y, trough)
  }

  private milking({ pieceId }: ThingDeed, loudness: number): void {
    const { scene, audio, animals } = this.parts
    const barn = animals()
    if (barn instanceof BarnRoom) barn.milk(pieceId)
    if (loudness <= 0) return
    MILK_JETS_MS.forEach((ms, jet) =>
      scene.time.delayedCall(ms, () => audio.play(MILK_JET_SOUNDS[jet]!, undefined, loudness)),
    )
  }

  /** What leaves a machine or an animal goes to whoever took it. */
  private taken({ action, sessionId, pieceId, itemId }: ThingDeed & DoneBy): void {
    const { deeds, imageOf } = this.parts
    const from =
      action === THING_DEED.takeCheese ||
      action === THING_DEED.takeSapling ||
      action === THING_DEED.takeFlour ||
      action === THING_DEED.takeBatch
        ? imageOf(pieceId)?.getCenter()
        : this.placeOf(pieceId, action === THING_DEED.milk ? 'animal' : 'nest')
    if (from && itemId) deeds.picksUp(sessionId, itemId, from)
  }

  /** Where a place of the coop or the barn is drawn (world px). */
  private placeOf(index: number, kind: 'feeder' | 'nest' | 'animal'): { x: number; y: number } | undefined {
    const room = this.parts.animals()
    if (!(room instanceof BarnRoom)) return kind === 'animal' ? undefined : room?.placeOf(index, kind)
    return kind === 'feeder' ? room.trough(index) : room.stalls[index]?.bucket
  }

  /** The lid stands open while things go in and out, and falls a while after the last. */
  private chestUsed({ pieceId }: ThingDeed, { loudness }: Blow): void {
    const { scene, audio, imageOf } = this.parts
    const chest = imageOf(pieceId)
    if (!chest) return
    const play = (sound: string) => loudness > 0 && audio.play(sound, undefined, loudness)
    const open = this.lids.get(pieceId)
    if (open) open.remove()
    else play(CHEST.sounds.open)
    chest.setFrame(CHEST.frames.open)
    const falls = scene.time.delayedCall(OTHERS_AT_WORK.lidMs, () => {
      this.lids.delete(pieceId)
      if (chest.active) chest.setFrame(CHEST.frames.closed)
      play(CHEST.sounds.close)
    })
    this.lids.set(pieceId, falls)
  }
}
