import {
  NPC_NOTICE_TILES,
  NPC_TALK_HOLD_MS,
  NPC_TALK_REACH_TILES,
  NPC_WALK_SPEED_TILES_PER_SECOND,
  PATH_ARRIVAL_DISTANCE_TILES,
  VILLAGE_NPCS,
  VILLAGE_NPC_IDS,
  brazilDay,
  brazilMinuteOfDay,
  facingOfTileDelta,
  findPath,
  isFacing,
  isVillageOpen,
  npcPlanAt,
  npcSpawn,
  strollSpawn,
  vec2,
  type CollisionGrid,
  type Facing,
  type GameMap,
  type NpcSaidReply,
  type Vec2,
  type VillageNpcId,
  NPC_LINES,
} from '@ff2/shared'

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
  /** Points still to reach, the next first; each leg is pathfound when it starts. */
  private goals: Vec2[] = []
  private path: Vec2[] = []
  private errand: Errand = 'post'
  private heldUntil = 0
  private strolledOnDay = -1

  constructor(
    readonly id: VillageNpcId,
    readonly state: NpcFields,
    private readonly spots: NpcSpots,
    private readonly grid: CollisionGrid,
    now: number,
  ) {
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
    this.followTheClock(now)
    const near = this.nearest(players, NPC_NOTICE_TILES)
    const walking = this.goals.length > 0 && this.state.outside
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

  /** A player asks to talk: in reach and out of doors, they turn to the player and answer with a line. */
  talk(player: Vec2, now: number, random: () => number): NpcSaidReply['line'] {
    if (!this.state.outside) return 'asleep'
    if (Math.hypot(player.x - this.state.x, player.y - this.state.y) > NPC_TALK_REACH_TILES) return 'far'
    this.heldUntil = now + NPC_TALK_HOLD_MS
    this.state.moving = false
    this.state.facing = this.facingTo(player)
    return Math.floor(random() * NPC_LINES[this.id].length)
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
    const today = brazilDay(now)
    if (plan === 'stroll' && this.strolledOnDay !== today && this.spots.stroll.length > 0) {
      this.strolledOnDay = today
      this.setOff('post', [...this.spots.stroll, this.spots.stroll[0]!, this.spots.post])
    }
  }

  private setOff(errand: Errand, goals: Vec2[]): void {
    this.errand = errand
    this.goals = goals.map((goal) => vec2(goal.x, goal.y))
    this.path = []
  }

  private walk(deltaMs: number): void {
    let budget = (NPC_WALK_SPEED_TILES_PER_SECOND * deltaMs) / 1000
    while (budget > 0 && this.goals.length > 0) {
      if (this.path.length === 0) {
        this.path = findPath(this.grid, this.state, this.goals[0]!)
        // Nowhere to go (a goal walled in): give the leg up rather than stand trying.
        if (this.path.length === 0) this.path = [this.goals[0]!]
      }
      const next = this.path[0]!
      const du = next.x - this.state.x
      const dv = next.y - this.state.y
      const distance = Math.hypot(du, dv)
      if (distance > 0) this.state.facing = facingOfTileDelta(du, dv, this.facing)
      if (distance <= budget + PATH_ARRIVAL_DISTANCE_TILES) {
        this.state.x = next.x
        this.state.y = next.y
        budget -= distance
        this.path.shift()
        if (this.path.length === 0) this.goals.shift()
        continue
      }
      this.state.x += (du / distance) * budget
      this.state.y += (dv / distance) * budget
      budget = 0
    }
    this.state.moving = this.goals.length > 0
    if (this.goals.length === 0) this.arrive()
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

  talk(npc: VillageNpcId, player: Vec2, now: number, random: () => number = Math.random): NpcSaidReply['line'] {
    return this.actors.get(npc)!.talk(player, now, random)
  }

  stateOf(npc: VillageNpcId): NpcFields {
    return this.actors.get(npc)!.state
  }
}
