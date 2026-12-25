import {
  farmTheftsToday,
  theftOutlookOn,
  theftWait,
  type FarmRoomView,
  type StealRequest,
  type TheftOutlook,
  type UsePlace,
  type Vec2,
} from '@ff2/shared'
import type Phaser from 'phaser'
import type { ChoreTaps } from '../chores/ChoreTaps'
import type { Errand } from '../chores/Errand'
import type { FarmerChores } from '../chores/FarmerChores'
import { THEFT_ICON, THEFT_TEXT } from '../constants/theft'
import type { Player } from '../entities/Player'
import type { Interactable } from '../interaction/Interactable'
import type { PlayerStore } from '../state/PlayerStore'
import type { Toast } from '../ui/kit/Toast'
import type { WorldWalker } from '../world/WorldWalker'
import type { FarmSession } from './FarmSession'
import type { FarmThefts } from './FarmThefts'
import { stepBackFrom } from './theftRules'

/** Something a visitor may take on a friend's farm: a ripe plant, an egg, an animal's milk. */
export interface Loot {
  /** Names it, apart from everything else in the same place. */
  readonly key: string
  readonly request: StealRequest
  readonly place: UsePlace
  /** Still there to be taken. */
  isReady(): boolean
  /** Its picture as it stands now, which its number stands over. */
  picture(): Phaser.GameObjects.Image | undefined
  /** What a tap on it opens. */
  tapped(): Interactable
}

export interface TheftErrandParts {
  thefts: Pick<FarmThefts, 'request' | 'refuse' | 'isTaking'>
  chores: FarmerChores
  taps: Pick<ChoreTaps, 'offered'>
  /** What the room shows of the farm. */
  farm: () => FarmRoomView
  store: Pick<PlayerStore, 'doc' | 'now'>
  session: Pick<FarmSession, 'reportPosition'>
  player: Player
  walker: Pick<WorldWalker, 'stopFollowing'>
  /** Whether a straight step between two ground points (tiles) meets nothing. */
  isClear: (from: Vec2, to: Vec2) => boolean
  toast: Pick<Toast, 'show'>
}

/**
 * What a visitor was told to take, one thing after another (Lucas 2026-12-25): each 'Pegar' joins the farmer's queue as
 * any other action does, and waits there for the bar before it. The room judges each theft as it is asked for; what the
 * limits of the day already refuse is refused here at the tap, with no walk for nothing.
 */
export class TheftErrands {
  constructor(private readonly parts: TheftErrandParts) {}

  /** 'Pegar' was chosen: he goes at once when he has nothing to do, else it waits its turn. */
  tell(loot: Loot): void {
    const { thefts, chores, walker, toast, store } = this.parts
    const { left, block } = this.outlook()
    if (block) {
      thefts.refuse(block, theftWait(store.now()))
      return
    }
    const errand = this.errandFor(loot)
    if (this.toldCount >= left) {
      chores.sayFull({ kind: 'errand', errand })
      toast.show(THEFT_TEXT.mostToday(farmTheftsToday(store.doc, this.ownerId, store.now()) + left), THEFT_ICON)
      return
    }
    walker.stopFollowing()
    chores.addErrand(errand)
  }

  /** What a tap on it offers: taking it or, once he was told to, what any other thing in his queue does. */
  target(loot: Loot): Interactable {
    const { chores, taps } = this.parts
    const tapped = loot.tapped()
    const choreId = chores.onErrand(loot.key)?.id
    return (choreId !== undefined && taps.offered({ ...tapped, choreId })) || tapped
  }

  private outlook(): TheftOutlook {
    const { farm, store } = this.parts
    const { robbable, theftLimit, theftsSuffered: suffered = 0, theftCeiling: ceiling = 0 } = farm()
    const visited = { ownerId: this.ownerId, isOwnerNew: !robbable && !theftLimit, suffered, ceiling }
    return theftOutlookOn(visited, store.doc, store.now())
  }

  /** Whose farm this is. */
  private get ownerId(): string {
    return this.parts.store.doc.steal.visit?.ownerId ?? ''
  }

  /** Thefts told and not over yet: on a friend's farm nothing else is an errand. */
  private get toldCount(): number {
    return this.parts.chores.all.filter(({ work }) => work.kind === 'errand').length
  }

  private errandFor(loot: Loot): Errand {
    const { thefts, session, player } = this.parts
    const { key, place, request } = loot
    return {
      key,
      place,
      leavesView: true,
      use: () => {
        // The room judges his reach by where he stands.
        session.reportPosition(player.position, player.facing, false)
        thefts.request(request)
      },
      picture: () => loot.picture(),
      tapped: () => loot.tapped(),
      stands: () => loot.isReady(),
      isGoingOn: () => thefts.isTaking,
      letGo: () => this.stepBackFrom(place.position),
    }
  }

  /** A step off his spot breaks the bar (THEFT.stillTiles). */
  private stepBackFrom(loot: Vec2): void {
    const { player, isClear } = this.parts
    const to = stepBackFrom(player.position, loot, (step) => isClear(player.position, step))
    if (to) player.walkPath([to])
  }
}
