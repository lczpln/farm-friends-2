import { VOICE_MSG, VOICE_PAIRING, VOICE_SIGNAL_LIMITS, type VoicePairedMessage } from '@ff2/shared'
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
  it('introduces two near players once both turned voice on, one of them making the offer', () => {
    const { voice, stand, sent } = room()
    stand('ana', 0)
    stand('rui', VOICE_PAIRING.joinTiles)
    voice.set('ana', true)
    expect(sent).toEqual([])
    voice.set('rui', true)
    voice.update()
    expect(sent).toEqual([
      { to: 'ana', type: VOICE_MSG.paired, message: { pair: 'pair-1', sessionId: 'rui', offers: true } },
      { to: 'rui', type: VOICE_MSG.paired, message: { pair: 'pair-1', sessionId: 'ana', offers: false } },
    ])
  })

  it('never introduces players out of range, in another area, or one player in two tabs', () => {
    const { voice, stand, sent } = room()
    stand('ana', 0)
    stand('far', VOICE_PAIRING.joinTiles + 1)
    stand('indoors', 0, 'house')
    stand('ana-tab', 0, 'farm', 'ana')
    for (const id of ['ana', 'indoors', 'ana-tab']) voice.set(id, true)
    stand('ana-tab', -10, 'farm', 'ana')
    voice.set('far', true)
    voice.update()
    expect(sent).toEqual([])
  })

  it('parts a pair only past the margin, and introduces them again when they come back', () => {
    const { voice, stand, news } = pairOfFriends()
    stand('rui', VOICE_PAIRING.leaveTiles)
    voice.update()
    expect(news()).toEqual([])
    stand('rui', VOICE_PAIRING.leaveTiles + 1)
    voice.update()
    expect(news()).toEqual(PARTED)
    stand('rui', VOICE_PAIRING.leaveTiles)
    voice.update()
    expect(news()).toEqual([])
    stand('rui', 1)
    voice.update()
    expect(news()).toEqual([`ana ${VOICE_MSG.paired}`, `rui ${VOICE_MSG.paired}`])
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

  it('drops setup sent too fast, then takes it again', () => {
    const { voice, news, wait, pair } = pairOfFriends()
    for (let i = 0; i < VOICE_SIGNAL_LIMITS.perSecond * 2; i++) voice.signal('ana', offer(pair))
    expect(news()).toHaveLength(VOICE_SIGNAL_LIMITS.perSecond)
    wait(1_000)
    voice.signal('ana', offer(pair))
    expect(news()).toHaveLength(1)
  })
})
