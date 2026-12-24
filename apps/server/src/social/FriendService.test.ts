import { FRIEND_REFUSAL, PLAYER_GROUP_MAX } from '@ff2/shared'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { insertPlayerRows, samplePlayerDoc } from '../testing/fixtures'
import { createTestDatabase } from '../testing/testDatabase'
import { FriendService } from './FriendService'
import { PlayerNotices } from './PlayerNotices'

let testDb: Awaited<ReturnType<typeof createTestDatabase>>
let friends: FriendService

beforeAll(async () => {
  testDb = await createTestDatabase()
}, 30_000)

afterAll(async () => {
  await testDb.close()
})

beforeEach(async () => {
  await testDb.reset()
  friends = new FriendService(testDb.db, new PlayerNotices())
})

const signUp = (id: string) => insertPlayerRows(testDb.db, samplePlayerDoc(id))

/** Signs up `count` new players and makes them friends of `player`. */
async function crowdFor(player: string, count: number): Promise<void> {
  for (let i = 0; i < count; i++) {
    const id = `amigo-${i}`
    await signUp(id)
    await friends.request(id, player)
    expect((await friends.accept(player, id)).ok).toBe(true)
  }
}

describe('the most friends a player may have', () => {
  it('turns requests and answers down on either side once a list is full, until a friendship ends', async () => {
    for (const id of ['cheia', 'cedo', 'tarde']) await signUp(id)
    // Both asked while there was still room: their requests wait.
    await friends.request('cedo', 'cheia')
    await friends.request('cheia', 'tarde')
    await crowdFor('cheia', PLAYER_GROUP_MAX)

    const mineFull = { ok: false, refusal: FRIEND_REFUSAL.listFull }
    const theirsFull = { ok: false, refusal: FRIEND_REFUSAL.theirListFull, name: 'cheia' }
    expect(await friends.accept('cheia', 'cedo')).toEqual(mineFull)
    // Asking who already asked would accept them.
    expect(await friends.request('cheia', 'cedo')).toEqual(mineFull)
    expect(await friends.accept('tarde', 'cheia')).toEqual(theirsFull)
    await signUp('nova')
    expect(await friends.request('nova', 'cheia')).toEqual(theirsFull)
    expect(await friends.request('cheia', 'nova')).toEqual(mineFull)
    // Nothing was lost or stored on the way.
    const list = await friends.list('cheia')
    expect([list.friends.length, list.received, list.sent]).toEqual([
      PLAYER_GROUP_MAX,
      [{ name: 'cedo' }],
      [{ name: 'tarde' }],
    ])

    // Either side may end a friendship, once; the place is free at once.
    expect(await friends.unfriend('amigo-0', 'cheia')).toEqual({ ok: true, value: { name: 'cheia' } })
    expect(await friends.areFriends('cheia', 'amigo-0')).toBe(false)
    expect(await friends.unfriend('cheia', 'amigo-0')).toEqual({ ok: false, refusal: FRIEND_REFUSAL.notFriends })
    expect((await friends.accept('cheia', 'cedo')).ok).toBe(true)
  })

  it('gives the last place to one of two requests accepted at once', async () => {
    for (const id of ['cheia', 'um', 'dois']) await signUp(id)
    await friends.request('um', 'cheia')
    await friends.request('dois', 'cheia')
    await crowdFor('cheia', PLAYER_GROUP_MAX - 1)
    const answers = await Promise.all([friends.accept('cheia', 'um'), friends.accept('cheia', 'dois')])
    expect(answers.filter((answer) => answer.ok)).toHaveLength(1)
    expect((await friends.friendIdsOf('cheia')).size).toBe(PLAYER_GROUP_MAX)
  })

  it('leaves a request alone when asked to unfriend who only asked', async () => {
    for (const id of ['dora', 'rosa']) await signUp(id)
    await friends.request('dora', 'rosa')
    expect(await friends.unfriend('rosa', 'dora')).toEqual({ ok: false, refusal: FRIEND_REFUSAL.notFriends })
    expect((await friends.list('rosa')).received).toEqual([{ name: 'dora' }])
  })
})
