import {
  CAT_LINES,
  CAT_MEOW_MIN_GAP_MS,
  CAT_STARTLE_RUN_TILES,
  PATRICIA_BACK_OFF_TILES,
  brazilMinuteOfDay,
  isLineClear,
  isVillageOpen,
  triggersAllergy,
  npcSpawn,
  strollSpawn,
  type CollisionGrid,
  type GameMap,
  type Vec2,
  type VillageCatView,
} from '@ff2/shared'
import { NpcWalker } from './npcWalker'
import type { VillageNpcs } from './villageNpcs'

// The exported susto and espirrar cycles, followed by time to read her line.
const STARTLE_MS = 400
const SNEEZE_MS = 700
const LINE_MS = 3500
const NAP_MS = 24_000
const REST_MS = 5000
/** The first stop: on the lane this far short of Patricia, near enough to make her sneeze. */
const PAST_PATRICIA_TILES = 2

/** Try straight away first, then fan out if a building or the fountain is behind the walker. */
function escape(grid: CollisionGrid, from: Vec2, other: Vec2, tiles: number): Vec2 {
  const angle = Math.atan2(from.y - other.y, from.x - other.x)
  for (const turn of [0, 1, -1, 2, -2, 3, -3, 4, -4]) {
    const heading = angle + (turn * Math.PI) / 8
    const end = { x: from.x + tiles * Math.cos(heading), y: from.y + tiles * Math.sin(heading) }
    if (isLineClear(grid, from, end)) return end
  }
  return { x: from.x, y: from.y }
}

/** A single authoritative route. Every loop takes in the square, homes, shops and the southern village road. */
export class VillageCat {
  private readonly square: Vec2
  private readonly route: Vec2[]
  private readonly walk: NpcWalker
  private readonly run: NpcWalker
  private next = 0
  private open: boolean
  private restUntil: number
  private lastAllergy = -Infinity
  private meowAt: number
  constructor(
    private readonly map: GameMap,
    private readonly cat: VillageCatView,
    now: number,
    private readonly random: () => number = Math.random,
  ) {
    this.walk = new NpcWalker(map.collision, 1.6)
    this.run = new NpcWalker(map.collision, 5)
    this.open = isVillageOpen(brazilMinuteOfDay(now))
    this.square = map.spawns.get(strollSpawn(0))!
    const south = map.spawns.get(npcSpawn('cedinho', 'posto'))!
    const stall = map.spawns.get(npcSpawn('patricia', 'posto'))!
    this.route = [
      { x: stall.x - PAST_PATRICIA_TILES, y: stall.y },
      map.spawns.get(npcSpawn('ana', 'casa'))!,
      map.spawns.get(npcSpawn('cedinho', 'casa'))!,
      map.spawns.get(strollSpawn(3))!,
      map.spawns.get(npcSpawn('cida', 'casa'))!,
      { x: south.x + 1.5, y: south.y },
      this.square,
    ]
    Object.assign(cat, {
      x: this.square.x,
      y: this.square.y,
      facing: 'down',
      pose: this.open ? 'idle' : 'dormir',
      meows: 0,
      line: '',
      sneezing: false,
    })
    this.restUntil = now + REST_MS
    this.meowAt = now + REST_MS
  }

  update(deltaMs: number, now: number, npcs: VillageNpcs): void {
    const cat = this.cat
    const open = isVillageOpen(brazilMinuteOfDay(now))
    if (open !== this.open) {
      this.open = open
      this.run.setOff([])
      this.walk.setOff(open ? [] : [this.square])
      this.restUntil = now
      this.next = 0
    }
    cat.sneezing = now - this.lastAllergy < SNEEZE_MS
    if (now - this.lastAllergy >= LINE_MS) cat.line = ''
    if (!open) {
      cat.pose = !this.walk.walking || this.walk.step(cat, deltaMs, 'down') ? 'dormir' : 'walk'
      return
    }
    const patricia = npcs.stateOf('patricia')
    if (patricia.outside && triggersAllergy(cat, patricia, now - this.lastAllergy)) {
      const grid = this.map.collision
      const back = new NpcWalker(grid, 3)
      back.setOff([escape(grid, patricia, cat, PATRICIA_BACK_OFF_TILES)])
      npcs.backOffPatricia(back, cat, now + SNEEZE_MS, now + LINE_MS)
      this.lastAllergy = now
      cat.line = CAT_LINES[Math.floor(this.random() * CAT_LINES.length)]!
      cat.sneezing = true
      cat.pose = 'susto'
      this.walk.setOff([])
      this.run.setOff([escape(grid, cat, patricia, CAT_STARTLE_RUN_TILES)])
    }
    if (this.run.walking) {
      if (now - this.lastAllergy < STARTLE_MS) return
      const arrived = this.run.step(cat, deltaMs, 'down')
      cat.pose = arrived ? 'idle' : 'walk'
      if (arrived) this.restUntil = now + REST_MS
      return
    }
    if (now >= this.restUntil) {
      if (!this.walk.walking) {
        this.walk.setOff([this.route[this.next]!])
        this.next = (this.next + 1) % this.route.length
      }
      cat.pose = 'walk'
      if (this.walk.step(cat, deltaMs, 'down')) {
        const nap = this.next === 0
        this.restUntil = now + (nap ? NAP_MS : REST_MS)
        cat.pose = nap ? 'dormir' : 'idle'
      }
    }
    if (cat.pose !== 'dormir' && now >= this.meowAt) {
      cat.meows++
      this.meowAt = now + CAT_MEOW_MIN_GAP_MS * (1 + this.random())
    }
  }
}
