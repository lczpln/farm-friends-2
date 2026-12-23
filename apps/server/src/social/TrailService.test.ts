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
let now = FIXED_NOW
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
  now = FIXED_NOW
  store = new GameStore(createPostgresPersistence(testDb.db))
  friends = new FriendService(testDb.db, new PlayerNotices())
  online = new Set<string>()
  trail = new TrailService({ db: testDb.db, store, friends, now: () => now, isOnline: (id) => online.has(id) })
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
  it("lists one's own gate, friends' and the closest suggestions, north to south", async () => {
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
      ['perto', TRAIL_GATE_KIND.suggested],
      ['longe', TRAIL_GATE_KIND.suggested],
    ])
    expect(reply?.gates.every((gate) => gate.biome === 'campo')).toBe(true)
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

  it('tells which friends are playing now, never a suggested neighbour', async () => {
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

  it('keeps the suggestions for the day and turns one into a friend gate at once', async () => {
    await farmer('me', 0)
    await farmer('a', 1)
    await farmer('b', 2)
    await trail.trailOf('me')
    await farmer('closer', 0.2)
    const kinds = async () => (await trail.trailOf('me'))?.gates.map((gate) => `${gate.owner}:${gate.kind}`)
    expect(await kinds()).toEqual(['me:own', 'a:suggested', 'b:suggested'])

    await befriend('a', 'me')
    expect(await kinds()).toEqual(['me:own', 'closer:suggested', 'a:friend', 'b:suggested'])
  })

  it('has no suggestions with three friends, and nothing for a player without a farm', async () => {
    await farmer('me', 0)
    for (const [i, id] of ['x', 'y', 'z'].entries()) {
      await farmer(id, i + 1)
      await befriend('me', id)
    }
    await farmer('stranger', 0.1)
    const reply = await trail.trailOf('me')
    expect(reply?.gates.some((gate) => gate.kind === TRAIL_GATE_KIND.suggested)).toBe(false)
    expect(await trail.trailOf('nobody')).toBeNull()
  })
})
