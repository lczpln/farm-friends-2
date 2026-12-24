import { VOICE_MSG } from '@ff2/shared'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { VOICE_CONNECT_TIMEOUT_MS, VOICE_SIGNAL_EVERY_MS } from '../constants/voice'
import { Microphone } from './Microphone'
import { VoiceChat, type VoiceRoom } from './VoiceChat'
import type { VoiceSpeaker } from './VoiceSpeaker'

/** A browser connection that agrees to everything. */
class FakeConnection {
  readonly sender = { replaceTrack: vi.fn(() => Promise.resolve()) }
  readonly close = vi.fn()
  readonly createOffer = vi.fn(() => Promise.resolve({ type: 'offer', sdp: 'offer' }))
  localDescription: unknown = null
  remoteDescription: unknown = null
  connectionState = 'new'
  onconnectionstatechange: (() => void) | null = null
  ontrack: ((event: { track: unknown }) => void) | null = null
  addTransceiver = () => ({ sender: this.sender })
  getTransceivers = () => [{ sender: this.sender }]
  setLocalDescription = (description: unknown = { type: 'answer', sdp: 'answer' }) => {
    this.localDescription = description
    return Promise.resolve()
  }
  setRemoteDescription = (description: unknown) => {
    this.remoteDescription = description
    return Promise.resolve()
  }
  become(state: string) {
    this.connectionState = state
    this.onconnectionstatechange?.()
  }
  get saying() {
    return (this.sender.replaceTrack.mock.lastCall as unknown[] | undefined)?.[0] ?? null
  }
}

function fakeSignal() {
  const listeners = new Set<() => void>()
  const signal = (listener: () => void) => void listeners.add(listener)
  signal.remove = (listener: () => void) => void listeners.delete(listener)
  return { signal, fire: () => listeners.forEach((listener) => listener()) }
}

function fakeRoom() {
  const handlers = new Map<string, (message: unknown) => void>()
  const drop = fakeSignal()
  const reconnect = fakeSignal()
  const send = vi.fn()
  const room = {
    sessionId: 'me',
    state: {
      farmers: new Map([
        ['me', { playerId: 'p-me', x: 0, y: 0 }],
        ['ana', { playerId: 'p-ana', x: 1, y: 0 }],
      ]),
    },
    connection: { isOpen: true },
    send,
    onMessage: (type: string, handler: (message: unknown) => void) => {
      handlers.set(type, handler)
      return () => handlers.delete(type)
    },
    onDrop: drop.signal,
    onReconnect: reconnect.signal,
  } as unknown as VoiceRoom
  return {
    room,
    send,
    drop: drop.fire,
    reconnect: reconnect.fire,
    tell: (type: string, message: unknown) => handlers.get(type)?.(message),
  }
}

/** Lets the setup steps waiting on promises run. */
const settle = () => vi.advanceTimersByTimeAsync(0)

function setup(kept = { on: true }) {
  const connections: FakeConnection[] = []
  const track = { stop: vi.fn(), onended: null as (() => void) | null }
  const stream = { getAudioTracks: () => [track], getTracks: () => [track] } as unknown as MediaStream
  const getUserMedia = vi.fn(() => Promise.resolve(stream))
  const speaker = { place: vi.fn(), heardVolume: vi.fn(() => 1), destroy: vi.fn() }
  const setCapturing = vi.fn()
  const voice = new VoiceChat({
    mic: (onChange) => new Microphone({ setCapturing }, onChange, { getUserMedia }),
    connection: () => {
      const connection = new FakeConnection()
      connections.push(connection)
      return connection as unknown as RTCPeerConnection
    },
    speaker: () => speaker as unknown as VoiceSpeaker,
    kept,
  })
  return { voice, connections, track, stream, getUserMedia, speaker, setCapturing }
}

const PAIRED = { pair: 'x', sessionId: 'ana', offers: true }

describe('VoiceChat', () => {
  beforeEach(() => void vi.useFakeTimers())
  afterEach(() => void vi.useRealTimers())

  it('listens from the start without asking for the microphone; a tap opens it and the paired player hears it', async () => {
    const { voice, connections, track, getUserMedia } = setup()
    const { room, send, tell } = fakeRoom()
    voice.enter(room)
    expect(send).toHaveBeenLastCalledWith(VOICE_MSG.set, { on: true })
    tell(VOICE_MSG.paired, PAIRED)
    await settle()
    expect(connections[0]!.saying).toBeNull()
    expect(getUserMedia).not.toHaveBeenCalled()

    expect(await voice.openMic()).toBe('open')
    await vi.advanceTimersByTimeAsync(VOICE_SIGNAL_EVERY_MS)
    expect(connections[0]!.saying).toBe(track)
    expect(send).toHaveBeenLastCalledWith(VOICE_MSG.signal, { pair: 'x', description: { type: 'offer', sdp: 'offer' } })
  })

  it('answers an offer with a muted line, which carries the microphone once it opens', async () => {
    const { voice, connections, track } = setup()
    const { room, send, tell } = fakeRoom()
    voice.enter(room)
    tell(VOICE_MSG.paired, { ...PAIRED, offers: false })
    tell(VOICE_MSG.signal, { pair: 'x', description: { type: 'offer', sdp: 'theirs' } })
    await vi.advanceTimersByTimeAsync(VOICE_SIGNAL_EVERY_MS)
    expect(send).toHaveBeenLastCalledWith(VOICE_MSG.signal, {
      pair: 'x',
      description: { type: 'answer', sdp: 'answer' },
    })
    expect(connections[0]!.saying).toBeNull()
    await voice.openMic()
    await settle()
    expect(connections[0]!.saying).toBe(track)
  })

  it('muting stops the capture for real and keeps the line for hearing', async () => {
    const { voice, connections, track, setCapturing } = setup()
    const { room, tell } = fakeRoom()
    voice.enter(room)
    await voice.openMic()
    tell(VOICE_MSG.paired, PAIRED)
    voice.closeMic()
    await settle()
    expect(track.stop).toHaveBeenCalled()
    expect(setCapturing).toHaveBeenLastCalledWith(false)
    expect(connections[0]!.saying).toBeNull()
    expect(connections[0]!.close).not.toHaveBeenCalled()
    expect(voice.isOn).toBe(true)
  })

  it('after a drop or on another map voice is still on, but the microphone waits for a tap', async () => {
    const { voice, connections, getUserMedia } = setup()
    const first = fakeRoom()
    voice.enter(first.room)
    await voice.openMic()
    first.tell(VOICE_MSG.paired, PAIRED)
    first.drop()
    expect(voice.isMicOpen).toBe(false)
    expect(connections[0]!.close).toHaveBeenCalled()
    first.reconnect()
    expect(first.send).toHaveBeenLastCalledWith(VOICE_MSG.set, { on: true })

    await voice.openMic()
    const next = fakeRoom()
    voice.enter(next.room)
    expect(next.send).toHaveBeenLastCalledWith(VOICE_MSG.set, { on: true })
    expect(voice.isMicOpen).toBe(false)
    expect(getUserMedia).toHaveBeenCalledTimes(2)
  })

  it('a permission given after the player left the map opens nothing', async () => {
    const { voice, getUserMedia, stream, track } = setup()
    let allow: (stream: MediaStream) => void = () => undefined
    getUserMedia.mockImplementationOnce(() => new Promise((resolve) => (allow = resolve)))
    const leave = voice.enter(fakeRoom().room)
    const outcome = voice.openMic()
    leave()
    allow(stream)
    expect(await outcome).toBe('cancelled')
    expect(track.stop).toHaveBeenCalled()
    expect(voice.isMicOpen).toBe(false)
  })

  it('turned off, it stays off the next time the game opens, until a tap on the microphone', async () => {
    const kept = { on: true }
    const first = setup(kept)
    const { room, send, tell } = fakeRoom()
    first.voice.enter(room)
    tell(VOICE_MSG.paired, PAIRED)
    first.voice.setOn(false)
    expect(first.connections[0]!.close).toHaveBeenCalled()
    expect(send).toHaveBeenLastCalledWith(VOICE_MSG.set, { on: false })

    const { voice } = setup(kept)
    const next = fakeRoom()
    voice.enter(next.room)
    expect(next.send).not.toHaveBeenCalled()
    await voice.openMic()
    expect(next.send).toHaveBeenLastCalledWith(VOICE_MSG.set, { on: true })
    expect(kept.on).toBe(true)
  })

  it('a refused microphone leaves the player listening', async () => {
    const { voice, getUserMedia, setCapturing } = setup()
    getUserMedia.mockImplementationOnce(() => Promise.reject(new Error('NotAllowedError')))
    voice.enter(fakeRoom().room)
    expect(await voice.openMic()).toBe('denied')
    expect(voice.isOn).toBe(true)
    expect(setCapturing).toHaveBeenLastCalledWith(false)
  })

  it('tries a failed connection once more, then says who it could not reach', async () => {
    const { voice, connections } = setup()
    const { room, tell } = fakeRoom()
    voice.onFailed = vi.fn()
    voice.enter(room)
    tell(VOICE_MSG.paired, PAIRED)
    connections[0]!.become('failed')
    await settle()
    expect(connections[0]!.createOffer).toHaveBeenLastCalledWith({ iceRestart: true })
    expect(voice.onFailed).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(VOICE_CONNECT_TIMEOUT_MS)
    expect(voice.onFailed).toHaveBeenCalledExactlyOnceWith('ana')
  })

  it('silences a player muted on the server, and only them', () => {
    const { voice, connections, speaker } = setup()
    const { room, tell } = fakeRoom()
    voice.enter(room)
    tell(VOICE_MSG.paired, PAIRED)
    connections[0]!.ontrack!({ track: {} })
    const speaking = vi.fn()
    voice.update(0, speaking)
    expect(speaking).toHaveBeenCalledWith('ana', 1)
    expect(speaker.place).toHaveBeenLastCalledWith(expect.anything(), expect.anything(), false)
    tell(VOICE_MSG.mutes, { players: ['p-ana'] })
    expect(voice.isMuted('ana')).toBe(true)
    voice.update(0, speaking)
    expect(speaker.place).toHaveBeenLastCalledWith(expect.anything(), expect.anything(), true)
  })
})
