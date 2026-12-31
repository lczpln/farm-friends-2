import { describe, expect, it } from 'vitest'
import { VOICE_SIGNAL_LIMITS } from '../constants/voice'
import { parseVoiceSignal } from './voiceProtocol'

const candidate = { candidate: 'candidate:1 1 udp 1 host.local 9 typ host', sdpMid: '0', sdpMLineIndex: 0 }

describe('parseVoiceSignal', () => {
  it('keeps the known fields of an offer and its candidates and drops any other', () => {
    const signal = { pair: 'p', description: { type: 'offer', sdp: 'v=0' }, candidates: [candidate] }
    expect(parseVoiceSignal({ ...signal, to: 'someone', candidates: [{ ...candidate, extra: 1 }] })).toEqual(signal)
  })

  it('passes the ICE generation to the browser and rejects oversized fragments', () => {
    const signal = (usernameFragment: string) => ({ pair: 'p', candidates: [{ ...candidate, usernameFragment }] })
    expect(parseVoiceSignal(signal('restart'))).toEqual(signal('restart'))
    expect(parseVoiceSignal(signal('x'.repeat(VOICE_SIGNAL_LIMITS.usernameFragmentChars + 1)))).toBeNull()
  })

  it.each([
    ['no message', null],
    ['no pair', { description: { type: 'offer', sdp: 'v=0' } }],
    ['nothing to pass on', { pair: 'p' }],
    ['an unknown description', { pair: 'p', description: { type: 'rollback', sdp: '' } }],
    [
      'a huge description',
      { pair: 'p', description: { type: 'offer', sdp: 'x'.repeat(VOICE_SIGNAL_LIMITS.sdpChars + 1) } },
    ],
    ['no candidates in the list', { pair: 'p', candidates: [] }],
    [
      'too many candidates',
      { pair: 'p', candidates: Array(VOICE_SIGNAL_LIMITS.candidatesPerMessage + 1).fill(candidate) },
    ],
    [
      'a huge candidate',
      { pair: 'p', candidates: [{ ...candidate, candidate: 'x'.repeat(VOICE_SIGNAL_LIMITS.candidateChars + 1) }] },
    ],
    ['a bad media line', { pair: 'p', candidates: [{ ...candidate, sdpMLineIndex: -1 }] }],
  ])('refuses %s', (_what, raw) => {
    expect(parseVoiceSignal(raw)).toBeNull()
  })
})
