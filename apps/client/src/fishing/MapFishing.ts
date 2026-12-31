import { FARM_MSG, needsFishingLesson, vec2, type GameMap, type Vec2 } from '@ff2/shared'
import type { Room } from '@colyseus/sdk'
import type Phaser from 'phaser'
import type { GameAudio } from '../audio/GameAudio'
import { SOUND } from '../constants/audio'
import type { RiverFishingDebug } from '../debug/worldDebugApi'
import type { Player } from '../entities/Player'
import type { FarmSession } from '../farm/FarmSession'
import type { MapFeedback } from '../farm/mapFeedback'
import { XpTally } from '../farm/XpTally'
import type { SceneHorses } from '../horses/SceneHorses'
import type { RemoteFarmers } from '../net/RemoteFarmers'
import { sendIfOpen } from '../net/sendIfOpen'
import { ToolChip } from '../ui/hud/ToolChip'
import type { Toast } from '../ui/kit/Toast'
import type { WorldWalker } from '../world/WorldWalker'
import type { WaterFloat } from '../world/water/waterRings'
import { FishingLesson } from './FishingLesson'
import { FishingSpot } from './FishingSpot'
import { bobberSpot, fishingStand, hasWater } from './fishingStand'
import { equipAtWater, type GearSwitchParts } from './GearSwitch'
import { goFishing } from './goFishing'
import { OthersFishing } from './OthersFishing'
import { RodInHand } from './RodInHand'

export interface MapFishingParts extends Pick<MapFeedback, 'feedback' | 'space'> {
  scene: Phaser.Scene
  room: Room
  map: GameMap
  session: FarmSession
  player: Player
  others: RemoteFarmers
  walker: WorldWalker
  audio: GameAudio
  toast: Toast
  horses: () => SceneHorses | undefined
  /** Whatever sheet is open closes: the Bolsa, the menu, the bubbles. */
  closeSheets: () => void
  /** He sets off for the water: what he was told before is off. */
  dropWork: () => void
  /** Where the buttons at the bottom of the screen begin. */
  buttonsTop: () => number
  /** Where the hand holds other tools too: their chip, and how each makes way for the other. */
  hand?: RodHand
}

/** The hand of a map that holds other tools besides the rod. */
export interface RodHand {
  chip: ToolChip
  putAway: () => void
  makeRoom: () => void
}

/**
 * All of fishing on a map: the rod in hand and its chip, the cast and its fight, the first lesson
 * and the lines of whoever fishes beside. `scenes/base/MapScene` makes one wherever the map has water to fish.
 */
export class MapFishing {
  readonly spot: FishingSpot
  private readonly chip: ToolChip
  /** The rod between casts. */
  readonly rod: RodInHand
  private readonly othersFishing: OthersFishing | undefined

  constructor(private readonly parts: MapFishingParts) {
    const { scene, room, map, session, player, others, audio, toast, feedback, space, closeSheets, hand } = parts
    const { store } = session
    this.chip = hand?.chip ?? new ToolChip(scene, () => this.putRodAway())
    this.rod = new RodInHand({
      map,
      doc: () => store.doc,
      player,
      chip: this.chip,
      cast: (water) => this.go(water),
      putAway: () => this.putRodAway(),
      makeRoom: hand?.makeRoom ?? closeSheets,
    })
    const lesson =
      needsFishingLesson(store.doc) && hasWater(map)
        ? new FishingLesson(scene, store.doc.look.body, parts.buttonsTop, (id, pitch, gain) =>
            audio.play(id, pitch, gain),
          )
        : undefined
    this.spot = new FishingSpot(scene, session, toast, {
      lesson,
      closePanels: closeSheets,
      spent: (energy, at) => feedback.emit('worked', { energy, screenX: at.x, screenY: at.y }),
      hooked: () => sendIfOpen(room, FARM_MSG.hooked),
      landed: (itemId, from) => feedback.emit('harvested', { itemId, qty: 1, screenX: from.x, screenY: from.y }),
      play: (id, pitch) => audio.play(id, pitch),
      toScreen: (world) => space.toScreen(world),
      noEnergy: () => feedback.emit('noEnergy', {}),
      bagFull: () => {
        const farmer = space.farmerOnScreen()
        feedback.emit('bagFull', { screenX: farmer.x, screenY: farmer.headTop })
      },
      xp: new XpTally(feedback),
      rod: this.rod,
    })
    if (!hasWater(map)) return
    this.othersFishing = new OthersFishing({
      scene,
      room,
      remote: others,
      now: () => store.now(),
      ear: () => player.position,
      toScreen: (world) => space.toScreen(world),
      play: (id, semitones, gain) => audio.play(id, semitones, gain),
    })
    others.keepNamesOff(this.othersFishing)
  }

  /** A cast, its fight or its catch has the screen: taps are its beats, and no sheet opens. */
  get ownsTap(): boolean {
    return this.spot.ownsTap
  }

  /** The line is out: he stands where he is. */
  get isActive(): boolean {
    return this.spot.active
  }

  get isRodHeld(): boolean {
    return this.rod.isHeld
  }

  /** Where the chip under the screen begins while the rod is out. */
  get chipTop(): number | undefined {
    return this.chip.top
  }

  /** The float nearest to matter to the water: one's own, else another's. */
  get float(): WaterFloat | undefined {
    return this.spot.float ?? this.othersFishing?.float
  }

  gestureOf(sessionId: string) {
    return this.othersFishing?.gestureOf(sessionId)
  }

  owns(gameObject: Phaser.GameObjects.GameObject): boolean {
    return this.chip.owns(gameObject) || (this.spot.lesson?.owns(gameObject) ?? false)
  }

  tap(): void {
    this.spot.tap()
  }

  cancel(): void {
    this.spot.cancel()
  }

  /** Changes the rod or the bait from the Bolsa. */
  equip(itemId: string, parts: GearSwitchParts): void {
    equipAtWater(this.parts.session, this.rod, itemId, parts)
  }

  /** Goes to the bank by the tapped water (tiles) and casts, from a bubble or with the rod already in hand. */
  go(tapped: Vec2): void {
    const { map, player, audio, walker, horses, dropWork } = this.parts
    dropWork()
    walker.follow()
    goFishing(
      {
        map,
        player,
        fishing: this.spot,
        denied: () => audio.play(SOUND.denied),
        walkTo: (u, v, onArrival) => walker.walkTo(u, v, onArrival),
        onFoot: (place, run) => {
          const ride = horses()
          if (ride) ride.onFoot(place, run)
          else run()
        },
      },
      vec2(tapped.x, tapped.y),
    )
  }

  /** The rod back into the Bolsa: its check, or a tap off the water. */
  putRodAway(): void {
    const { walker, feedback, hand } = this.parts
    if (hand) return hand.putAway()
    walker.cancelArrival()
    const rod = this.chip.putAway()
    if (rod) feedback.emit('toolStowed', { iconId: rod.iconId, screenX: rod.x, screenY: rod.y })
  }

  /** The chip goes at once (the water took the farmer). */
  hideChip(): void {
    this.chip.hide()
  }

  /** Once a frame. `isHidden`: a sheet lies over the water. */
  update(deltaMs: number, isHidden: boolean): void {
    this.spot.update(deltaMs, isHidden)
  }

  /** Once a frame, after the other players were drawn. */
  updateOthers(): void {
    this.othersFishing?.update()
  }

  /** What scripted checks read. */
  state(): RiverFishingDebug {
    const { map, player } = this.parts
    const into = bobberSpot(map, player.position)
    const bank = into ? fishingStand(map, into, player.position) : undefined
    return {
      state: this.spot.state,
      water: into ? { u: into.x, v: into.y } : null,
      bank: bank ? { u: bank.x, v: bank.y } : null,
      msToTarget: this.spot.msToTarget(),
      catchText: this.spot.catchText,
      rodHeld: this.rod.isHeld,
      others: this.othersFishing?.shown ?? { phases: [], catches: [] },
    }
  }
}
