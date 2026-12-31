import {
  PLAYER_GROUP_MAX,
  VOICE_MSG,
  VOICE_DISTANCE,
  VOICE_PAIRING,
  VOICE_SIGNAL_LIMITS,
  type VoicePairedMessage,
} from '@ff2/shared'
import { describe, expect, it } from 'vitest'
import { VoicePairs, type VoicePlace } from './VoicePairs'

function room() {
  const places = new Map<string, VoicePlace>()
  const sent: { to: string; type: string; message: unknown }[] = []
  let now = 0
  let ids = 0
  const voice = new VoicePairs({
    placeOf: (sessionId) => places.get(sessionId),
    send: (to, type, message) => sent.push({ to, type, message }),
    now: () => now,
    newPairId: () => `pair-${++ids}`,
  })
  return {
    voice,
    sent,
    stand: (id: string, x: number, area = 'farm', playerId = id) => places.set(id, { playerId, area, x, y: 0 }),
    go: (id: string) => places.delete(id),
    wait: (ms: number) => (now += ms),
    /** What was sent since the last look, as "who type". */
    news: () => sent.splice(0).map(({ to, type }) => `${to} ${type}`),
  }
}

/** Ana and Rui with voice on, three tiles apart, already introduced. */
function pairOfFriends() {
  const world = room()
  world.stand('ana', 0)
  world.stand('rui', 3)
  world.voice.set('ana', true)
  world.voice.set('rui', true)
  const { pair } = world.sent.splice(0)[0]!.message as VoicePairedMessage
  return { ...world, pair }
}

const PARTED = [`ana ${VOICE_MSG.parted}`, `rui ${VOICE_MSG.parted}`]
const offer = (pair: string) => ({ pair, description: { type: 'offer', sdp: 'v=0' } })

describe('VoicePairs', () => {
  it('only confirms an active seat and can confirm it again without replacing its pair', () => {
    const { voice, stand, news } = room()
    expect(voice.set('ana', true)).toBe(false)
    stand('ana', 0)
    stand('rui', 1)
    voice.set('rui', true)
    expect(voice.set('ana', true)).toBe(true)
    expect(news()).toHaveLength(2)
    expect(voice.set('ana', true)).toBe(true)
    expect(news()).toEqual([])
  })

  it('introduces two near players once both turned voice on, one of them making the offer', () => {
    const { voice, stand, sent } = room()
    stand('ana', 0)
    stand('rui', VOICE_DISTANCE.silentTiles)
    voice.set('ana', true)
    expect(sent).toEqual([])
    voice.set('rui', true)
    voice.update()
    expect(sent).toEqual([
      { to: 'ana', type: VOICE_MSG.paired, message: { pair: 'pair-1', sessionId: 'rui', offers: true, generation: 1 } },
      {
        to: 'rui',
        type: VOICE_MSG.paired,
        message: { pair: 'pair-1', sessionId: 'ana', offers: false, generation: 1 },
      },
    ])
  })

  it('never introduces players in another area or one player in two tabs', () => {
    const { voice, stand, sent } = room()
    stand('ana', 0)
    stand('indoors', 0, 'house')
    stand('ana-tab', 0, 'farm', 'ana')
    for (const id of ['ana', 'indoors', 'ana-tab']) voice.set(id, true)
    stand('ana-tab', -10, 'farm', 'ana')
    voice.update()
    expect(sent).toEqual([])
  })

  it('repeats an unanswered introduction with increasing waits until the first signal, without a new pair', () => {
    const { voice, sent, news, wait, pair } = pairOfFriends()
    voice.signal('ana', { pair, description: { type: 'offer' } })
    wait(VOICE_PAIRING.retryMs - 1)
    voice.update()
    expect(sent).toEqual([])
    wait(1)
    voice.update()
    expect(sent).toEqual([
      { to: 'ana', type: VOICE_MSG.paired, message: { pair, sessionId: 'rui', offers: true, generation: 1 } },
      { to: 'rui', type: VOICE_MSG.paired, message: { pair, sessionId: 'ana', offers: false, generation: 1 } },
    ])
    const first = news()
    wait(VOICE_PAIRING.retryMs * 2 - 1)
    voice.update()
    expect(sent).toEqual([])
    wait(1)
    voice.update()
    expect(news()).toEqual(first)
    voice.signal('ana', offer(pair))
    news()
    wait(VOICE_PAIRING.retryMs * 8)
    voice.update()
    expect(sent).toEqual([])
  })

  it('never repeats the introduction once setup started or a seat left', () => {
    for (const alreadyTalking of [false, true]) {
      const { voice, wait, pair, news } = pairOfFriends()
      if (alreadyTalking) voice.signal('ana', offer(pair))
      else voice.left('ana')
      news()
      wait(VOICE_PAIRING.retryMs * 2)
      voice.update()
      expect(news()).toEqual([])
    }
  })

  it('keeps a muted room connected across distance and parts only the seats changing area', () => {
    const { voice, stand, sent, news } = room()
    const seats = Array.from({ length: PLAYER_GROUP_MAX }, (_, index) => String(index))
    for (const id of seats) {
      stand(id, Number(id) * VOICE_DISTANCE.silentTiles * 2)
      voice.set(id, true)
    }
    expect(sent).toHaveLength(PLAYER_GROUP_MAX * (PLAYER_GROUP_MAX - 1))
    for (const id of seats) expect(sent.filter(({ to }) => to === id)).toHaveLength(PLAYER_GROUP_MAX - 1)
    news()
    stand('0', VOICE_DISTANCE.silentTiles * 2)
    voice.update()
    expect(news()).toEqual([])
    stand('0', 0, 'house')
    voice.update()
    expect(news()).toHaveLength(2 * (PLAYER_GROUP_MAX - 1))
  })

  it('only pairs clients without a local microphone range gate within hearing distance', () => {
    const { voice, stand, news } = room()
    stand('ana', 0)
    stand('rui', VOICE_DISTANCE.silentTiles + 1)
    voice.set('ana', true)
    voice.set('rui', true, false)
    expect(news()).toEqual([])
    stand('rui', 1)
    voice.update()
    expect(news()).toHaveLength(2)
    stand('rui', VOICE_DISTANCE.silentTiles)
    voice.update()
    expect(news()).toEqual(PARTED)
  })

  it('replaces only the failed pair and ignores stale, duplicate and unauthorized retries', () => {
    const { voice, stand, news, wait, pair, sent } = pairOfFriends()
    stand('eve', 1)
    voice.set('eve', true)
    news()
    wait(VOICE_PAIRING.retryMs)
    voice.retry('eve', pair)
    expect(news()).toEqual([])
    voice.retry('rui', pair)
    const fresh = (sent[2]!.message as VoicePairedMessage).pair
    expect(fresh).not.toBe(pair)
    expect(news()).toEqual([...PARTED, `ana ${VOICE_MSG.paired}`, `rui ${VOICE_MSG.paired}`])
    voice.retry('ana', pair)
    voice.retry('ana', fresh)
    voice.signal('ana', offer(pair))
    expect(news()).toEqual([])
    wait(VOICE_PAIRING.retryMs)
    stand('rui', 0, 'house')
    voice.retry('ana', fresh)
    expect(news()).toEqual([])
  })

  it('stops both when one turns voice off, leaves, or goes to another area or map', () => {
    const ends: ((world: ReturnType<typeof pairOfFriends>) => void)[] = [
      ({ voice }) => voice.set('rui', false),
      ({ voice }) => voice.left('rui'),
      ({ stand }) => stand('rui', 3, 'house'),
      ({ go }) => go('rui'),
    ]
    for (const end of ends) {
      const world = pairOfFriends()
      end(world)
      world.voice.update()
      expect(world.news()).toEqual(PARTED)
    }
  })

  it('passes setup only to the other side of a standing pair', () => {
    const { voice, stand, sent, pair } = pairOfFriends()
    stand('eve', 1)
    voice.signal('eve', offer(pair))
    voice.signal('ana', offer('another-pair'))
    voice.signal('ana', { pair, description: { type: 'offer' } })
    expect(sent).toEqual([])
    voice.signal('ana', offer(pair))
    expect(sent.splice(0)).toEqual([{ to: 'rui', type: VOICE_MSG.signal, message: offer(pair) }])
    voice.set('rui', false)
    sent.length = 0
    voice.signal('ana', offer(pair))
    expect(sent).toEqual([])
  })

  it('rejects setup immediately across an area or room change before the next position check', () => {
    const { voice, stand, go, sent, pair } = pairOfFriends()
    stand('rui', 0, 'house')
    voice.signal('ana', offer(pair))
    expect(sent).toEqual([])
    stand('rui', 0)
    go('ana')
    voice.signal('rui', offer(pair))
    expect(sent).toEqual([])
  })

  it('drops setup sent too fast, then takes it again', () => {
    const { voice, news, wait, pair } = pairOfFriends()
    for (let i = 0; i < VOICE_SIGNAL_LIMITS.perSecond * 2; i++) voice.signal('ana', offer(pair))
    expect(news()).toHaveLength(VOICE_SIGNAL_LIMITS.perSecond)
    wait(1_000)
    voice.signal('ana', offer(pair))
    expect(news()).toHaveLength(1)
  })

  it('notices area changes even if the room updates a seat in place', () => {
    const place = { playerId: 'ana', area: 'farm', x: 0, y: 0 }
    const sent: string[] = []
    const voice = new VoicePairs({
      placeOf: (id) => (id === 'ana' ? place : { playerId: 'rui', area: 'farm', x: 1, y: 1 }),
      send: (to, type) => sent.push(to + ' ' + type),
      now: () => 0,
      newPairId: () => 'pair',
    })
    voice.set('ana', true)
    voice.set('rui', true)
    sent.length = 0
    place.area = 'house'
    voice.update()
    expect(sent).toEqual(PARTED)
  })
})
