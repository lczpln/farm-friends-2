import { blockCentroid, TRAIL_GATE_KIND, type PlayerDoc } from '@ff2/shared'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { GameStore } from '../store/GameStore'
import { createPostgresPersistence } from '../store/postgresPersistence'
import { FIXED_NOW, insertPlayerRows, samplePlayerDoc } from '../testing/fixtures'
import { createTestDatabase } from '../testing/testDatabase'
import { FriendService } from './FriendService'
import { PlayerNotices } from './PlayerNotices'
import { TrailService } from './TrailService'

let testDb: Awaited<ReturnType<typeof createTestDatabase>>
let store: GameStore
let friends: FriendService
let trail: TrailService
let online = new Set<string>()

beforeAll(async () => {
  testDb = await createTestDatabase()
}, 30_000)

afterAll(async () => {
  await testDb.close()
})

beforeEach(async () => {
  await testDb.reset()
  store = new GameStore(createPostgresPersistence(testDb.db))
  friends = new FriendService(testDb.db, new PlayerNotices())
  online = new Set<string>()
  trail = new TrailService({ db: testDb.db, store, friends, isOnline: (id) => online.has(id) })
})

/** A player whose farm stands `south` km below the Campo block's centre, seen playing now. */
async function farmer(id: string, south: number): Promise<PlayerDoc> {
  const doc = samplePlayerDoc(id)
  const centre = blockCentroid('campo')
  doc.farm = { ...doc.farm, biome: 'campo', world: { x: centre.x, y: centre.y + south } }
  doc.progress.seenAt = FIXED_NOW
  await insertPlayerRows(testDb.db, doc)
  store.addPlayer(doc)
  return doc
}

async function befriend(one: string, other: string): Promise<void> {
  await friends.request(one, other)
  await friends.accept(other, one)
}

describe('the trail route (#337, part 2)', () => {
  it('lists every farm north to south, each as it is to the player looking', async () => {
    await farmer('me', 0)
    await farmer('amiga', -0.5)
    await farmer('perto', 0.3)
    await farmer('longe', 1)
    await farmer('mais-longe', 1.2)
    await befriend('me', 'amiga')

    const reply = await trail.trailOf('me')
    expect(reply?.gates.map((gate) => [gate.owner, gate.kind])).toEqual([
      ['amiga', TRAIL_GATE_KIND.friend],
      ['me', TRAIL_GATE_KIND.own],
      ['perto', TRAIL_GATE_KIND.neighbour],
      ['longe', TRAIL_GATE_KIND.neighbour],
      ['mais-longe', TRAIL_GATE_KIND.neighbour],
    ])
    expect(reply?.gates.every((gate) => gate.biome === 'campo')).toBe(true)
    // The same farms at the same places for someone else, whose own gate and friends are others.
    const amiga = await trail.trailOf('amiga')
    expect(amiga?.gates.map(({ farm }) => farm)).toEqual(reply?.gates.map(({ farm }) => farm))
    expect(amiga?.gates.slice(0, 3).map((gate) => gate.kind)).toEqual([
      TRAIL_GATE_KIND.own,
      TRAIL_GATE_KIND.friend,
      TRAIL_GATE_KIND.neighbour,
    ])
  })

  it("carries a friend's own look for their plaque, and nobody else's", async () => {
    await farmer('me', 0)
    const amiga = await farmer('amiga', -0.5)
    amiga.look = { ...amiga.look, wearing: [{ item: 'cabelo-longo' }] }
    await farmer('perto', 0.3)
    await befriend('me', 'amiga')

    const reply = await trail.trailOf('me')
    expect(reply?.gates.map((gate) => [gate.owner, gate.look])).toEqual([
      ['amiga', amiga.look],
      ['me', undefined],
      ['perto', undefined],
    ])
  })

  it('tells which friends are playing now, never anyone else', async () => {
    await farmer('me', 0)
    await farmer('amiga', -0.5)
    await farmer('quieta', -0.4)
    await farmer('perto', 0.3)
    await befriend('me', 'amiga')
    await befriend('me', 'quieta')
    online = new Set(['me', 'amiga', 'perto'])

    const reply = await trail.trailOf('me')
    expect(reply?.gates.map((gate) => [gate.owner, gate.online])).toEqual([
      ['amiga', true],
      ['quieta', false],
      ['me', false],
      ['perto', false],
    ])
  })

  it('sees the farms of a trail opened earlier, a new friendship at once and no owner ids', async () => {
    await farmer('me', 0)
    await farmer('a', 1)
    const opened = trail.farms()
    await farmer('late', 0.2)
    const kinds = async () => (await trail.trailOf('me', opened))?.gates.map((gate) => `${gate.owner}:${gate.kind}`)
    expect(await kinds()).toEqual(['me:own', 'a:neighbour'])
    await befriend('a', 'me')
    expect(await kinds()).toEqual(['me:own', 'a:friend'])
    expect(JSON.stringify(await trail.trailOf('me', opened))).not.toContain('ownerId')
  })

  it('has nothing for a player without a farm', async () => {
    expect(await trail.trailOf('nobody')).toBeNull()
  })
})
