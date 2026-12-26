import { expect, it, vi } from 'vitest'
import { GAME_UNDER_MIC } from '../constants/voice'
import { lowerGameWhileCapturing } from './gameUnderMic'
import { Microphone } from './Microphone'

function micOver(getUserMedia: () => Promise<MediaStream>) {
  const setTargetAtTime = vi.fn()
  const setCapturing = vi.fn()
  const channel = lowerGameWhileCapturing({ setCapturing }, { setTargetAtTime }, () => 0)
  const mic = new Microphone(channel, () => undefined, { getUserMedia })
  return { mic, setCapturing, goingTo: () => setTargetAtTime.mock.lastCall?.[0] as number | undefined }
}

const recording = () => {
  const track = { stop: () => undefined }
  return { getTracks: () => [track], getAudioTracks: () => [track] } as unknown as MediaStream
}

it('lowers the game from the moment the microphone is asked for until it closes', async () => {
  const { mic, goingTo, setCapturing } = micOver(() => Promise.resolve(recording()))
  const opening = mic.open()
  expect(goingTo()).toBe(GAME_UNDER_MIC.share)
  await opening
  expect(goingTo()).toBe(GAME_UNDER_MIC.share)
  mic.close()
  expect(goingTo()).toBe(1)
  expect(setCapturing.mock.calls).toEqual([[true], [false]])
})

it('gives the game its volume back when the player refuses the microphone', async () => {
  const { mic, goingTo } = micOver(() => Promise.reject(new Error('refused')))
  await mic.open()
  expect(goingTo()).toBe(1)
})
