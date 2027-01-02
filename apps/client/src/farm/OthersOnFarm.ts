import {
  CELL_DEED,
  processorMaking,
  processorTaking,
  THING_DEED,
  tileToWorld,
  vec2,
  type AreaCell,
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
import { PROCESSOR_LOOK } from '../constants/processors'
import { BarnRoom } from './rooms/BarnRoom'
import type { CoopRoom } from './rooms/CoopRoom'
import { comeOut, splashWell, turnMill } from './machineFeel'
import type { OthersDeeds } from './OthersDeeds'
import type { Blow } from './TreeChop'
import type { WorkEffects } from './WorkEffects'

/** What goes from their hands into a place that makes something of it. */
const PUT_IN_MACHINE = [
  THING_DEED.fillMachine,
  THING_DEED.sowNursery,
  THING_DEED.millCorn,
  THING_DEED.bake,
  THING_DEED.craftMachine,
] as const
/** What comes out of such a place straight into their hands. */
const TAKEN_AS_IT_IS = [
  THING_DEED.takeSapling,
  THING_DEED.takeFlour,
  THING_DEED.takeBatch,
  THING_DEED.takeMachine,
] as const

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
    const { deeds, refreshPlots, popCrop, scene } = parts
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
    for (const action of PUT_IN_MACHINE)
      deeds.changes(action, ({ sessionId, pieceId, itemId }, { loudness }) => {
        const machine = parts.imageOf(pieceId)
        const processor = processorTaking(itemId)
        if (processor && loudness > 0) parts.audio.play(PROCESSOR_LOOK[processor].sound, undefined, loudness)
        if (machine && itemId) deeds.putsIn(sessionId, itemId, machine.getCenter())
      })
    for (const action of TAKEN_AS_IT_IS) deeds.changes(action, (deed) => this.taken(deed))
    deeds.changes(THING_DEED.emptyMachine, (deed) => {
      const machine = parts.imageOf(deed.pieceId)
      const processor = processorMaking(deed.itemId)
      if (machine && processor) comeOut(scene, machine, PROCESSOR_LOOK[processor].comesOut, () => this.taken(deed))
    })
    deeds.shows(THING_DEED.useChest, (deed, blow) => this.chestUsed(deed, blow))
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
      action === THING_DEED.emptyMachine || TAKEN_AS_IT_IS.some((taking) => taking === action)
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
