import {
  NPCS,
  NPC_TALK_REACH_TILES,
  NpcBody,
  VILLAGE_DAYS,
  VILLAGE_NPC_IDS,
  brazilDay,
  brazilMinuteOfDay,
  isVillageOpen,
  nextNpcLine,
  npcPlanAt,
  npcSpawn,
  strollSpawn,
  type CollisionGrid,
  type GameMap,
  type NpcSaidReply,
  type Vec2,
  type VillageNpcId,
  type VillagerMoment,
} from '@ff2/shared'
import { introduceNpc, type NpcFields } from './npcState'
import type { NpcWalker } from './npcWalker'

/** Where an NPC goes: their post and home door, and the fair square loop they walk once a day. */
interface NpcSpots {
  post: Vec2
  home: Vec2
  stroll: readonly Vec2[]
}

/** What an NPC is on the way to: once there, `post` stands, `home` goes in. */
type Errand = 'post' | 'home'

/** The village map's spots for every NPC; throws when the map lacks one (check:maps keeps them there). */
export function npcSpotsOf(map: GameMap): Map<VillageNpcId, NpcSpots> {
  const spawn = (name: string): Vec2 => {
    const at = map.spawns.get(name)
    if (!at) throw new Error(`the village map has no spawn "${name}"`)
    return at
  }
  const stroll: Vec2[] = []
  for (let index = 0; map.spawns.has(strollSpawn(index)); index++) stroll.push(spawn(strollSpawn(index)))
  return new Map(
    VILLAGE_NPC_IDS.map((npc) => [
      npc,
      { post: spawn(npcSpawn(npc, 'posto')), home: spawn(npcSpawn(npc, 'casa')), stroll },
    ]),
  )
}

/**
 * One NPC's day, run by the room: out at 5h from their door to their post, a walk around the fair square at their
 * stroll minute, back in at 19h. They stop and turn to a player who comes close, and hold still after a talk.
 */
class NpcActor {
  private readonly body: NpcBody<NpcFields>
  private errand: Errand = 'post'
  /** A temporary detour leaves the ordinary walk and its goals intact. */
  private retreat: { origin: Vec2; walker: NpcWalker; stepAt: number; returnAt: number; returning: boolean } | undefined
  private strolledOnDay = -1

  constructor(
    readonly id: VillageNpcId,
    readonly state: NpcFields,
    private readonly spots: NpcSpots,
    grid: CollisionGrid,
    now: number,
  ) {
    const { postFacing, strollMinute } = VILLAGE_DAYS[id]
    introduceNpc(state, id)
    this.body = new NpcBody(state, grid, NPCS[id].walkSpeed, postFacing)
    // A room opening mid-day finds them already at their post (or already in, at night).
    const open = isVillageOpen(brazilMinuteOfDay(now))
    this.body.placeAt(open ? spots.post : spots.home)
    this.body.turnTo(postFacing)
    state.outside = open
    // A walk already past today is not made up for.
    if (brazilMinuteOfDay(now) > strollMinute) this.strolledOnDay = brazilDay(now)
  }

  update(deltaMs: number, now: number, players: readonly Vec2[]): void {
    const retreat = this.retreat
    if (retreat) {
      if (now >= retreat.returnAt && !retreat.returning) {
        retreat.walker.setOff([retreat.origin])
        retreat.returning = true
      }
      this.state.moving = now >= retreat.stepAt && retreat.walker.walking
      if (this.state.moving) {
        const { facing } = this.body
        const arrived = retreat.walker.step(this.state, deltaMs, facing)
        if (!retreat.returning) this.body.turnTo(facing)
        else if (arrived) this.retreat = undefined
      }
      return
    }
    this.followTheClock(now)
    if (!this.body.isOnTheWay || !this.state.outside) this.body.lookAtPeople(players, now)
    else if (!this.body.waitForPeople(players, now) && this.body.walk(deltaMs)) this.arrive()
  }

  backOff(walker: NpcWalker, cat: Vec2, stepAt: number, returnAt: number): void {
    const { x, y } = this.state
    this.retreat = { origin: { x, y }, walker, stepAt, returnAt, returning: false }
    this.body.stand()
    this.body.face(cat)
  }

  /** A player asks to talk: in reach and out of doors, they turn to the player and answer with a line. */
  talk(
    player: Vec2,
    now: number,
    seen: string[],
    tip: boolean,
    random: () => number,
    moments: readonly VillagerMoment[],
  ): NpcSaidReply['line'] {
    if (!this.state.outside) return 'asleep'
    if (!this.body.isInReach(player)) return 'far'
    this.body.stand()
    this.body.attendTo(player, now)
    return nextNpcLine(this.id, { seen, now, tip, random, moments })
  }

  /** Whether the NPC is outside, standing at their post during open hours, and within reach of `player`. */
  isAtPost(player: Vec2, now: number): boolean {
    if (!this.state.outside || !isVillageOpen(brazilMinuteOfDay(now))) return false
    // A sneeze must not interrupt a sale, nor count a passing walker as a shopkeeper.
    const at = this.retreat?.origin ?? this.state
    if (Math.hypot(at.x - this.spots.post.x, at.y - this.spots.post.y) > NPC_POST_SLACK_TILES) {
      return false
    }
    const isNearThere = Math.hypot(player.x - at.x, player.y - at.y) <= NPC_TALK_REACH_TILES
    if (!isNearThere && !this.body.isInReach(player)) return false
    this.body.attendTo(player, now)
    return true
  }

  private followTheClock(now: number): void {
    const minute = brazilMinuteOfDay(now)
    const plan = npcPlanAt(this.id, minute)
    if (plan === 'inside') {
      if (this.state.outside && this.errand !== 'home') this.setOff('home', [this.spots.home])
      return
    }
    if (!this.state.outside) {
      // The 5h bell: out of the door and over to the post.
      this.state.outside = true
      this.body.placeAt(this.spots.home)
      this.setOff('post', [this.spots.post])
      return
    }
    // Open again before they got home (a check moved the clock): back to the post, or they would leave it by day.
    if (this.errand === 'home') this.setOff('post', [this.spots.post])
    const today = brazilDay(now)
    if (plan === 'stroll' && this.strolledOnDay !== today && this.spots.stroll.length > 0) {
      this.strolledOnDay = today
      this.setOff('post', [...this.spots.stroll, this.spots.stroll[0]!, this.spots.post])
    }
  }

  private setOff(errand: Errand, goals: Vec2[]): void {
    this.errand = errand
    this.body.setOff(goals)
  }

  private arrive(): void {
    if (this.errand === 'home') this.state.outside = false
    this.errand = 'post'
  }
}

/** Every NPC of a village copy. Each copy runs its own (they are where the clock says, so copies agree). */
export class VillageNpcs {
  private readonly actors = new Map<VillageNpcId, NpcActor>()

  constructor(map: GameMap, now: number, makeState: (npc: VillageNpcId) => NpcFields) {
    const spots = npcSpotsOf(map)
    for (const npc of VILLAGE_NPC_IDS) {
      this.actors.set(npc, new NpcActor(npc, makeState(npc), spots.get(npc)!, map.collision, now))
    }
  }

  update(deltaMs: number, now: number, players: readonly Vec2[]): void {
    for (const actor of this.actors.values()) actor.update(deltaMs, now, players)
  }

  talk(
    npc: VillageNpcId,
    player: Vec2,
    now: number,
    seen: string[],
    tip = false,
    random: () => number = Math.random,
    moments: readonly VillagerMoment[] = [],
  ): NpcSaidReply['line'] {
    return this.actors.get(npc)!.talk(player, now, seen, tip, random, moments)
  }

  isAtPost(npc: VillageNpcId, player: Vec2, now: number): boolean {
    return this.actors.get(npc)!.isAtPost(player, now)
  }

  backOffPatricia(walker: NpcWalker, cat: Vec2, stepAt: number, returnAt: number): void {
    this.actors.get('patricia')!.backOff(walker, cat, stepAt, returnAt)
  }

  stateOf(npc: VillageNpcId): NpcFields {
    return this.actors.get(npc)!.state
  }
}

/** How far from their post spot an NPC still counts as standing at their post (tiles). */
const NPC_POST_SLACK_TILES = 0.5
