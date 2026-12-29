import {
  NPC_NOTICE_TILES,
  NPC_TALK_HOLD_MS,
  NPC_TALK_REACH_TILES,
  NPC_WALK_SPEED_TILES_PER_SECOND,
  VILLAGE_NPCS,
  VILLAGE_NPC_IDS,
  brazilDay,
  brazilMinuteOfDay,
  facingOfTileDelta,
  isFacing,
  isVillageOpen,
  nextAnaLine,
  nextGuilhermeLine,
  npcPlanAt,
  npcSpawn,
  strollSpawn,
  type CollisionGrid,
  type Facing,
  type GameMap,
  type NpcSaidReply,
  type Vec2,
  type VillageNpcId,
  NPC_LINES,
  CEDINHO,
  LURDINHA,
  type Storyteller,
  type VillagerMoment,
} from '@ff2/shared'
import { NpcWalker } from './npcWalker'

/** The villagers whose lines go on from where each player left them. */
const STORYTELLERS: Partial<Record<VillageNpcId, Storyteller>> = { cedinho: CEDINHO, lurdinha: LURDINHA }

/** The fields of an NPC the room shares with its players (NpcView); the schema object or a plain one in tests. */
export interface NpcFields {
  name: string
  look: string
  x: number
  y: number
  facing: string
  moving: boolean
  outside: boolean
}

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
  private readonly walker: NpcWalker
  private errand: Errand = 'post'
  private heldUntil = 0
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
    this.walker = new NpcWalker(grid, NPC_WALK_SPEED_TILES_PER_SECOND)
    // A room opening mid-day finds them already at their post (or already in, at night).
    const open = isVillageOpen(brazilMinuteOfDay(now))
    const at = open ? spots.post : spots.home
    state.x = at.x
    state.y = at.y
    state.outside = open
    state.facing = VILLAGE_NPCS[id].postFacing
    state.moving = false
    // A walk already past today is not made up for.
    if (brazilMinuteOfDay(now) > VILLAGE_NPCS[id].strollMinute) this.strolledOnDay = brazilDay(now)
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
        const facing = this.facing
        const arrived = retreat.walker.step(this.state, deltaMs, facing)
        if (!retreat.returning) this.state.facing = facing
        else if (arrived) this.retreat = undefined
      }
      return
    }
    this.followTheClock(now)
    const near = this.nearest(players, NPC_NOTICE_TILES)
    const walking = this.walker.walking && this.state.outside
    if (!walking) {
      this.state.moving = false
      this.state.facing = near ? this.facingTo(near) : VILLAGE_NPCS[this.id].postFacing
      return
    }
    // Easy to tap: a walker waits while a player is close or just talked to them.
    if (near || now < this.heldUntil) {
      this.state.moving = false
      if (near) this.state.facing = this.facingTo(near)
      return
    }
    this.walk(deltaMs)
  }

  backOff(walker: NpcWalker, cat: Vec2, stepAt: number, returnAt: number): void {
    const { x, y } = this.state
    this.retreat = { origin: { x, y }, walker, stepAt, returnAt, returning: false }
    this.state.moving = false
    this.state.facing = this.facingTo(cat)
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
    if (Math.hypot(player.x - this.state.x, player.y - this.state.y) > NPC_TALK_REACH_TILES) return 'far'
    this.heldUntil = now + NPC_TALK_HOLD_MS
    this.state.moving = false
    this.state.facing = this.facingTo(player)
    if (this.id === 'ana') return nextAnaLine(seen, tip)
    if (this.id === 'guilherme') return nextGuilhermeLine(seen)
    const storyteller = STORYTELLERS[this.id]
    if (storyteller) return storyteller.next(seen, now, moments)
    return Math.floor(random() * NPC_LINES[this.id].length)
  }

  /** Whether the NPC is outside, standing at their post during open hours, and within reach of `player`. */
  isAtPost(player: Vec2, now: number): boolean {
    if (!this.state.outside || !isVillageOpen(brazilMinuteOfDay(now))) return false
    // A sneeze must not interrupt a sale, nor count a passing walker as a shopkeeper.
    const at = this.retreat?.origin ?? this.state
    if (Math.hypot(at.x - this.spots.post.x, at.y - this.spots.post.y) > NPC_POST_SLACK_TILES) {
      return false
    }
    if (
      Math.min(
        Math.hypot(player.x - at.x, player.y - at.y),
        Math.hypot(player.x - this.state.x, player.y - this.state.y),
      ) > NPC_TALK_REACH_TILES
    )
      return false
    this.heldUntil = now + NPC_TALK_HOLD_MS
    this.state.facing = this.facingTo(player)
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
      this.state.x = this.spots.home.x
      this.state.y = this.spots.home.y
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
    this.walker.setOff(goals)
  }

  private walk(deltaMs: number): void {
    const arrived = this.walker.step(this.state, deltaMs, this.facing)
    this.state.moving = this.walker.walking
    if (arrived) this.arrive()
  }

  private arrive(): void {
    if (this.errand === 'home') this.state.outside = false
    this.errand = 'post'
  }

  private nearest(players: readonly Vec2[], within: number): Vec2 | undefined {
    let best: Vec2 | undefined
    let bestDistance = within
    for (const player of players) {
      const distance = Math.hypot(player.x - this.state.x, player.y - this.state.y)
      if (distance <= bestDistance) {
        best = player
        bestDistance = distance
      }
    }
    return best
  }

  private facingTo(target: Vec2): Facing {
    return facingOfTileDelta(target.x - this.state.x, target.y - this.state.y, this.facing)
  }

  private get facing(): Facing {
    return isFacing(this.state.facing) ? this.state.facing : VILLAGE_NPCS[this.id].postFacing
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
