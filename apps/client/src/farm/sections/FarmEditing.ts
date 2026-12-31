import {
  FARM_MSG,
  FARM_REFUSAL,
  canPlaceHere,
  isFenceItem,
  isMachineId,
  plannedPrice,
  tileToWorld,
  vec2,
  type MachineId,
  type Vec2,
} from '@ff2/shared'
import Phaser from 'phaser'
import { SOUND } from '../../constants/audio'
import { FRIENDS_TEXT } from '../../constants/friends'
import { SHOP_TEXT } from '../../constants/shop'
import { BAG_FULL_NOTE, COIN_ICON, FEEL } from '../../constants/ui'
import { MovePiece } from '../../edit/MovePiece'
import { onRoomMessage } from '../../net/onRoomMessage'
import { sendIfOpen } from '../../net/sendIfOpen'
import type { BagAction } from '../../ui/BagPanel'
import type { PlaceAction } from '../bagViews'
import { FarmFence } from '../fence/FarmFence'
import type { FarmMap } from './FarmMap'
import type { FarmSections } from './FarmSections'
import { hasCompany, layoutOf, type FarmRoomState } from './farmView'

/** The owner rearranges the farm: a piece in hand, one placed or stored, and the decoration fence they lay (Lucas 2026-12-28). */
export class FarmEditing {
  readonly fence: FarmFence
  /** What is in hand to be set down; only on the owner's own farm. */
  mover: MovePiece | undefined
  /** Machines on the way back to the Bolsa, by what they were on the farm: they fly once the server took them. */
  private readonly returning = new Map<number, { frame: MachineId; point: Vec2 }>()

  constructor(
    private readonly scene: FarmMap,
    private readonly farm: FarmSections,
  ) {
    this.fence = this.makeFence()
  }

  /** Everything the hand may lift stands. */
  start(): void {
    const { session } = this.scene
    session.on('answered', (command, outcome) => {
      if (command.type !== 'guardar') return
      const flight = this.returning.get(command.placed)
      this.returning.delete(command.placed)
      if (flight && !outcome.refusal) this.flyToBag(flight.frame, flight.point)
    })
    session.on('refused', () => this.returning.clear())
    if (!session.canWork) return
    this.hearTheRoom()
    this.payForPlans()
    this.mover = this.makeMover()
  }

  get isActive(): boolean {
    return !!this.mover?.active
  }

  /** "Colocar" on a decoration, a machine or the fence. */
  placeAction(id: Parameters<PlaceAction>[0]): BagAction {
    const { scene, farm } = this
    const label = SHOP_TEXT.place
    const area = farm.currentArea
    if (!area || !canPlaceHere(area, id) || farm.interior?.resting) return { label, disabled: true, locked: true }
    if (isFenceItem(id)) {
      const holdFence = () => {
        farm.hand.putAway()
        this.stopWork()
        farm.hand.touch.held.holdFence(id)
      }
      return { label, run: holdFence }
    }
    if (hasCompany(scene)) return { label, disabled: true, locked: true, onDisabled: () => this.sayHasVisitor() }
    return {
      label,
      run: (_, point) => {
        scene.bag.close()
        farm.hand.putAway()
        this.stopWork()
        this.mover?.place(id, point)
      },
    }
  }

  move(pieceId: number): void {
    this.stopWork()
    this.mover?.start(pieceId)
  }

  /** Puts something the owner had placed back in the Bolsa. */
  store(placed: number): void {
    const { session, toast, audio } = this.scene
    if (!session.canWork || !this.farm.currentArea) return
    this.stopWork()
    if (hasCompany(this.scene)) return this.sayHasVisitor()
    const entry = session.store.doc.layout.placed.find(({ id }) => id === placed)
    const { refusal } = session.run({ type: 'guardar', placed })
    if (refusal === FARM_REFUSAL.bagFull) toast.show(BAG_FULL_NOTE.text)
    if (!refusal && entry && isMachineId(entry.frame)) {
      const scale = this.farm.interior?.roomScale ?? 1
      const { x, y } = tileToWorld(entry.position.x, entry.position.y, vec2())
      this.returning.set(placed, { frame: entry.frame, point: vec2(x * scale, y * scale) })
    } else audio.play(refusal ? SOUND.denied : SOUND.toolStowed)
  }

  sayHasVisitor(): void {
    this.scene.toast.show(FRIENDS_TEXT.hasVisitor)
  }

  private stopWork(): void {
    const { queue, walker, bubbles } = this.scene
    queue.chores.clear()
    walker.halt()
    bubbles.close()
  }

  private flyToBag(id: MachineId, world: Vec2): void {
    const { audio, bag, feel } = this.scene
    const land = () => {
      audio.play(SOUND.toolStowed)
      bag.pulseButton(false)
    }
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) land()
    else feel.flying.fly(id, feel.space.toScreen(world), () => bag.buttonCentre(), 1, land)
  }

  private hearTheRoom(): void {
    const room = this.scene.room!
    room.onDrop(() => this.mover?.denied())
    onRoomMessage(room, FARM_MSG.editDenied, () => {
      this.mover?.denied()
      this.sayHasVisitor()
    })
  }

  /** What was planned at the carpentry is paid as it is set down: the coins fly to its place. */
  private payForPlans(): void {
    const { session, hud, feel, audio } = this.scene
    session.on('answered', (command, outcome) => {
      if (command.type !== 'construir' || !command.position || outcome.refusal) return
      const cost = plannedPrice(command.what)
      if (!cost) return
      const from = hud.coinCentre()
      const at = tileToWorld(command.position.x, command.position.y, vec2())
      hud.showChange(-cost)
      feel.flying.fly(
        COIN_ICON,
        from,
        () => feel.space.toScreen(at),
        FEEL.maxCoinsFlying,
        () => audio.playInRow(SOUND.coin),
      )
    })
  }

  private makeMover(): MovePiece {
    const { scene, farm } = this
    const { session, map, pieceImages: images, shadows, audio, toast, effects, pan, walker, player } = scene
    const room = scene.room!
    return new MovePiece(scene, {
      interior: () => (farm.interior?.inside ? farm.interior : undefined),
      facing: () => player.facing,
      returnMachine: (id, point) => this.flyToBag(id, point),
      session,
      map,
      images,
      shadows,
      audio,
      toast,
      effects,
      pan,
      walker,
      occupants: function* () {
        for (const farmer of (room.state as FarmRoomState).farmers.values()) if (!farmer.owner) yield farmer
      },
      uncover: (id, x, y) => farm.visits?.thefts.dog?.story.uncover(id, x, y) ?? false,
      lift: (id) => {
        if (!hasCompany(scene)) return sendIfOpen(room, FARM_MSG.beginEdit, id)
        this.sayHasVisitor()
        return false
      },
      cancel: () => sendIfOpen(room, FARM_MSG.cancelEdit),
      liftGarden: (piece) => farm.gardens.lift(piece),
      landed: (piece) => farm.pieceMoved(map.pieces.indexOf(piece)),
      workLanded: () => farm.works?.repairs.sync(),
    })
  }

  /** The owner's from the doc, so it answers at once, a visitor's from the room. */
  private makeFence(): FarmFence {
    const { scene, farm } = this
    const { session, shadows, interactions, effects, feel, player } = scene
    const { toast, audio, costTag, bag, flying } = scene.ui
    const fence = new FarmFence({
      scene,
      session,
      shadows,
      interactions,
      standing: layoutOf(scene).fence ?? [],
      effects,
      audio,
      toast,
      costTag,
      bag,
      flying,
      feedback: feel.feedback,
      space: feel.space,
      ear: () => player.position,
      countChanged: () => farm.hand.touch.held.refreshToolChip(),
      moved: () => farm.clearing?.reblockGround(),
    })
    if (session.canWork) {
      const stop = session.store.watch(
        ({ layout }) => JSON.stringify(layout.fence ?? []),
        () => fence.show(session.store.doc.layout.fence),
      )
      scene.events.once(Phaser.Scenes.Events.SHUTDOWN, stop)
    }
    return fence
  }
}
