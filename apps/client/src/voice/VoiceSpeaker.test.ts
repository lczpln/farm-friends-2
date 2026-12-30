import { afterEach, describe, expect, it, vi } from 'vitest'
import { VoiceSpeaker } from './VoiceSpeaker'

function setup() {
  const play = vi.fn().mockResolvedValue(undefined)
  class Pump {
    play = play
    pause = vi.fn()
    paused = true
  }
  vi.stubGlobal('Audio', Pump)
  vi.stubGlobal('MediaStream', class {})
  const param = { value: 0, setTargetAtTime: vi.fn() }
  const node = () => ({
    connect: (next: AudioNode) => next,
    disconnect: vi.fn(),
    gain: param,
    frequency: param,
    pan: param,
  })
  const read = vi.fn()
  const context = {
    createMediaStreamSource: node,
    createAnalyser: () => ({ ...node(), getFloatTimeDomainData: read }),
    createBiquadFilter: node,
    createGain: node,
    createStereoPanner: node,
  } as unknown as AudioContext
  return { play, read, create: () => new VoiceSpeaker(context, {} as MediaStreamTrack, {} as AudioNode) }
}

describe('VoiceSpeaker playback', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('retries a refused play on interaction and never restarts after departure', async () => {
    const { play, create } = setup()
    play.mockRejectedValueOnce(new Error('NotAllowedError'))
    const speaker = create()
    await Promise.resolve()
    expect(play).toHaveBeenCalledTimes(1)
    speaker.resume()
    expect(play).toHaveBeenCalledTimes(2)
    speaker.destroy()
    speaker.resume()
    expect(play).toHaveBeenCalledTimes(2)
  })

  it('samples quiet tracks infrequently but reacts promptly when speech resumes', () => {
    const { read, create } = setup()
    const speaker = create()
    speaker.place({ x: 0, y: 0 }, { x: 1, y: 0 }, false)
    for (let ms = 0; ms < 1000; ms += 10) expect(speaker.heardVolume(ms)).toBe(0)
    expect(read.mock.calls.length).toBeLessThan(20)
    read.mockImplementation((samples: Float32Array) => samples.fill(0.5))
    expect(speaker.heardVolume(1100)).toBe(1)
  })
})
