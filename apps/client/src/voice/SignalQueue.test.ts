import { VOICE_SIGNAL_LIMITS } from '@ff2/shared'
import { describe, expect, it } from 'vitest'
import { SignalQueue } from './SignalQueue'

const candidate = (name: string) => ({ candidate: name, sdpMid: '0', sdpMLineIndex: 0 })

describe('SignalQueue', () => {
  it('leaves room for a full offer alongside candidates with ICE generation identifiers', () => {
    const queue = new SignalQueue()
    const { candidatesPerMessage, candidateChars, sdpChars } = VOICE_SIGNAL_LIMITS
    queue.describe('a', { type: 'offer', sdp: 's'.repeat(sdpChars) })
    for (let i = 0; i < candidatesPerMessage; i++)
      queue.addCandidate('a', {
        ...candidate('c'.repeat(candidateChars)),
        usernameFragment: 'x'.repeat(VOICE_SIGNAL_LIMITS.usernameFragmentChars),
      })
    const first = queue.next()
    expect(JSON.stringify(first).length).toBeLessThan(16 * 1024)
    expect(first!.candidates!.length + queue.next()!.candidates!.length).toBe(candidatesPerMessage)
  })

  it('sends a description with its candidates, gives every pair its turn and forgets a parted pair', () => {
    const queue = new SignalQueue()
    const { candidatesWithDescription: candidatesPerMessage } = VOICE_SIGNAL_LIMITS
    queue.describe('a', { type: 'offer', sdp: 'sdp-a' })
    for (let i = 0; i <= candidatesPerMessage; i++) queue.addCandidate('a', candidate(`a${i}`))
    queue.addCandidate('b', candidate('b0'))
    queue.addCandidate('c', candidate('c0'))
    queue.drop('c')

    const first = queue.next()
    expect(first).toMatchObject({ pair: 'a', description: { type: 'offer', sdp: 'sdp-a' } })
    expect(first?.candidates).toHaveLength(candidatesPerMessage)
    expect(queue.next()).toEqual({ pair: 'b', candidates: [candidate('b0')] })
    expect(queue.next()).toEqual({ pair: 'a', candidates: [candidate(`a${candidatesPerMessage}`)] })
    expect(queue.next()).toBeUndefined()
  })
})
