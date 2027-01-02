import { FARM_PIECE, REPAIR_ID, type FarmRoomView } from '@ff2/shared'
import { fixtureNamed } from '../../scenes/base/fixture'
import { listenForVisits } from '../../net/VisitNotices'
import { FarmThefts } from '../FarmThefts'
import { playGateArrival } from '../GateArrival'
import { LuckErrands } from '../LuckErrands'
import { PowderThrow } from '../PowderThrow'
import { TheftErrands } from '../TheftErrands'
import type { FarmMap } from './FarmMap'
import type { FarmSections } from './FarmSections'
import { farmEntrance, gateDoorOf } from './farmGate'

/** Friends on the farm: how they come in, what they take from it (#191) and the good luck they throw on it (#359). */
export class FarmVisits {
  readonly thefts: FarmThefts
  /** The owner is rearranging the farm: whoever visits waits at the gate until it is done. */
  isWaiting = false

  constructor(
    private readonly scene: FarmMap,
    private readonly farm: FarmSections,
  ) {
    const { room, hud, toast, audio } = scene
    listenForVisits(
      room!,
      (text, icon) => hud.notify(toast, text, icon),
      (id) => audio.play(id),
    )
    this.thefts = this.makeThefts()
  }

  /** What a visitor is told to take or to bless joins their queue; an owner takes nothing from themselves. */
  makeErrands(): { theftErrands?: TheftErrands; luckErrands?: LuckErrands } {
    const { scene, farm, thefts } = this
    const { session, room, store, player, walker, toast, effects, audio, feel } = scene
    if (session.canWork || !room) return {}
    const { chores, taps } = scene.queue
    const shared = { chores, taps, store, session, player, walker, toast }
    const theftErrands = new TheftErrands({
      ...shared,
      thefts,
      farm: () => room.state as FarmRoomView,
      isClear: (from, to) => farm.isStepClear(from, to),
    })
    if (farm.interior) farm.interior.coop.theftErrands = theftErrands
    const luckErrands = new LuckErrands({
      ...shared,
      scene,
      room,
      effects,
      powder: new PowderThrow(scene),
      audio,
      feedback: feel.feedback,
    })
    return { theftErrands, luckErrands }
  }

  waitAtGate(isWaiting: boolean): void {
    const released = this.isWaiting && !isWaiting
    this.isWaiting = isWaiting
    if (released && this.scene.hasArrived) this.comeIn()
  }

  /** A visitor walks onto a friend's farm through its gate, which opens with its sound (#168). */
  comeIn(): void {
    const { scene } = this
    const { map, interactions, audio, walkUp } = scene
    const door = gateDoorOf(map)
    if (!door) return
    playGateArrival({
      scene,
      gates: interactions.gatesOf(door.name),
      door,
      entrance: farmEntrance(map),
      play: (id) => audio.play(id),
      walkTo: (x, y) => walkUp.to({ x, y }),
    })
  }

  private makeThefts(): FarmThefts {
    const { scene, farm } = this
    const { remote, player, session, map, walkUp, audio, toast, feel } = scene
    const doghouse = farm.works?.repairs.imageOf(REPAIR_ID.casinha)
    return new FarmThefts({
      area: () => farm.currentArea,
      keepNamesOffBar: (bounds, id) => remote.keepNamesOffBar(bounds, id),
      localGesture: (gesture) => player.setTheft(gesture),
      doghouse,
      story: {
        home: fixtureNamed(scene, FARM_PIECE.house)?.image,
        store: session.store,
        collision: () => map.collision,
        walker: () => scene.walker,
      },
      doghouseGround: () => doghouse && farm.editing.mover?.groundUnder(doghouse),
      position: () => player.position,
      walk: (x, y) => walkUp.to({ x, y }),
      walking: () => player.isWalkingPath,
      clear: (from, to) => farm.isStepClear(from, to),
      stop: () => {
        scene.walker.cancelArrival()
        player.stopPath()
      },
      blocked: () =>
        farm.isStopped || (!farm.isOutdoors && farm.interior?.friendsDepth === undefined) || !!scene.fishing?.ownsTap,
      scene,
      room: scene.room!,
      owner: session.canWork,
      crops: farm.field.crops,
      treeIn: (u, v) => farm.clearing?.wilds.fruitTreeIn(u, v),
      shakeLeavesLoose: (tree) => scene.ambient.shakeLoose(tree),
      refreshWilds: () => farm.clearing?.sync(),
      audio,
      toast,
      feedback: feel.feedback,
      dropRest: () => scene.queue.chores.clear(),
      barShown: () => scene.queue.pins.standAgain(),
      toScreen: (world) => feel.space.toScreen(world),
      footOf: (sessionId) => (sessionId === scene.room?.sessionId ? player.sprite : remote.footOf(sessionId)),
    })
  }
}
