import {
  BREJO_MSG,
  INTERIOR_MAP,
  TRAVEL_MSG,
  FARM_CLOSE,
  VOICE_MSG,
  VOICE_PAIRING,
  VOICE_DISTANCE,
  PLAYER_GROUP_MAX,
  VOICE_SIGNAL_LIMITS,
} from '@ff2/shared'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { JOIN_DOC_TIMEOUT_MS } from '../constants/net'
import { VOICE_CONNECT_TIMEOUT_MS, VOICE_SIGNAL_EVERY_MS, VOICE_TRAVEL_MAX_MS } from '../constants/voice'
import { Microphone } from './Microphone'
import { VoiceChat, type VoiceRoom } from './VoiceChat'
import type { VoiceSpeaker } from './VoiceSpeaker'

/** A browser connection that agrees to everything. */
class FakeConnection {
  readonly sender = { replaceTrack: vi.fn(() => Promise.resolve()) }
  readonly close = vi.fn()
  readonly addIceCandidate = vi.fn((_candidate: unknown) => Promise.resolve())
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

function fakeSignal<T extends unknown[] = []>() {
  const listeners = new Set<(...args: T) => void>()
  const signal = (listener: (...args: T) => void) => void listeners.add(listener)
  signal.remove = (listener: (...args: T) => void) => void listeners.delete(listener)
  return { signal, fire: (...args: T) => listeners.forEach((listener) => listener(...args)) }
}

function fakeRoom() {
  const handlers = new Map<string, (message: unknown) => void>()
  const drop = fakeSignal()
  const reconnect = fakeSignal()
  const leave = fakeSignal<[number]>()
  const send = vi.fn()
  const farmers = new Map([
    ['me', { playerId: 'p-me', area: 'farm', x: 0, y: 0 }],
    ['ana', { playerId: 'p-ana', area: 'farm', x: 1, y: 0 }],
  ])
  const room = {
    sessionId: 'me',
    state: { farmers },
    connection: { isOpen: true },
    send,
    onMessage: (type: string, handler: (message: unknown) => void) => {
      handlers.set(type, handler)
      return () => handlers.delete(type)
    },
    onDrop: drop.signal,
    onReconnect: reconnect.signal,
    onLeave: leave.signal,
  } as unknown as VoiceRoom
  return {
    room,
    farmers,
    send,
    drop: drop.fire,
    reconnect: reconnect.fire,
    leave: leave.fire,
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
  const makeSpeaker = vi.fn(() => speaker as unknown as VoiceSpeaker)
  const setCapturing = vi.fn()
  const voice = new VoiceChat({
    mic: (onChange) => new Microphone({ setCapturing }, onChange, { getUserMedia }),
    connection: () => {
      const connection = new FakeConnection()
      connections.push(connection)
      return connection as unknown as RTCPeerConnection
    },
    speaker: makeSpeaker,
    kept,
  })
  return { voice, connections, track, stream, getUserMedia, speaker, makeSpeaker, setCapturing }
}

const PAIRED = { pair: 'x', sessionId: 'ana', offers: true }

describe('VoiceChat', () => {
  beforeEach(() => void vi.useFakeTimers())
  afterEach(() => void vi.useRealTimers())

  it('listens from the start without asking for the microphone; a tap opens it and the paired player hears it', async () => {
    const { voice, connections, track, getUserMedia } = setup()
    const { room, send, tell } = fakeRoom()
    voice.enter(room, 'p-me')
    expect(send).toHaveBeenLastCalledWith(VOICE_MSG.set, { on: true, area: true })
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
    voice.enter(room, 'p-me')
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
    voice.enter(room, 'p-me')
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

  it('after a drop or an unannounced room change the microphone waits for a tap', async () => {
    const { voice, connections, getUserMedia } = setup()
    const first = fakeRoom()
    voice.enter(first.room, 'p-me')
    await voice.openMic()
    first.tell(VOICE_MSG.paired, PAIRED)
    first.drop()
    expect(voice.isMicOpen).toBe(false)
    expect(connections[0]!.close).toHaveBeenCalled()
    first.reconnect()
    expect(first.send).toHaveBeenLastCalledWith(VOICE_MSG.set, { on: true, area: true })

    await voice.openMic()
    const next = fakeRoom()
    voice.enter(next.room, 'p-me')
    expect(next.send).toHaveBeenLastCalledWith(VOICE_MSG.set, { on: true, area: true })
    expect(voice.isMicOpen).toBe(false)
    expect(getUserMedia).toHaveBeenCalledTimes(2)
  })

  it('a permission given after the player left the map opens nothing', async () => {
    const { voice, getUserMedia, stream, track } = setup()
    let allow: (stream: MediaStream) => void = () => undefined
    getUserMedia.mockImplementationOnce(() => new Promise((resolve) => (allow = resolve)))
    const leave = voice.enter(fakeRoom().room, 'p-me')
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
    first.voice.enter(room, 'p-me')
    tell(VOICE_MSG.paired, PAIRED)
    first.voice.setOn(false)
    expect(first.connections[0]!.close).toHaveBeenCalled()
    expect(send).toHaveBeenLastCalledWith(VOICE_MSG.set, { on: false })

    const { voice } = setup(kept)
    const next = fakeRoom()
    voice.enter(next.room, 'p-me')
    expect(next.send).not.toHaveBeenCalled()
    await voice.openMic()
    expect(next.send).toHaveBeenLastCalledWith(VOICE_MSG.set, { on: true, area: true })
    expect(kept.on).toBe(true)
  })

  it('a refused microphone leaves the player listening', async () => {
    const { voice, getUserMedia, setCapturing } = setup()
    getUserMedia.mockImplementationOnce(() => Promise.reject(new Error('NotAllowedError')))
    voice.enter(fakeRoom().room, 'p-me')
    expect(await voice.openMic()).toBe('denied')
    expect(voice.isOn).toBe(true)
    expect(setCapturing).toHaveBeenLastCalledWith(false)
  })

  it('tries a failed connection once more, then says who it could not reach', async () => {
    const { voice, connections } = setup()
    const { room, tell } = fakeRoom()
    voice.onFailed = vi.fn()
    voice.enter(room, 'p-me')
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
    voice.enter(room, 'p-me')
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

  it('automatically replaces only the failed pair, while muted, with increasing waits', async () => {
    const { voice, connections, getUserMedia } = setup()
    const { room, tell, send } = fakeRoom()
    voice.enter(room, 'p-me')
    tell(VOICE_MSG.paired, PAIRED)
    tell(VOICE_MSG.paired, { ...PAIRED, pair: 'y', sessionId: 'rui' })
    connections[1]!.become('connected')
    const retry = () => send.mock.calls.filter(([type]) => type === VOICE_MSG.retry)
    for (const [attempt, pair] of ['x', 'x2'].entries()) {
      await vi.advanceTimersByTimeAsync(2 * VOICE_CONNECT_TIMEOUT_MS + VOICE_PAIRING.retryMs * 2 ** attempt - 1)
      expect(retry()).toHaveLength(attempt)
      await vi.advanceTimersByTimeAsync(VOICE_SIGNAL_EVERY_MS + 1)
      expect(retry().at(-1)).toEqual([VOICE_MSG.retry, { pair }])
      tell(VOICE_MSG.parted, { pair, retrying: true })
      tell(VOICE_MSG.paired, { ...PAIRED, pair: pair + '2' })
    }
    expect(getUserMedia).not.toHaveBeenCalled()
    expect(connections[1]!.close).not.toHaveBeenCalled()
    expect(connections).toHaveLength(4)
  })

  it('recovers from a persistent disconnection but tolerates a short interruption', async () => {
    const { voice, connections } = setup()
    const { room, tell } = fakeRoom()
    voice.enter(room, 'p-me')
    tell(VOICE_MSG.paired, PAIRED)
    const peer = connections[0]!
    peer.become('connected')
    peer.become('disconnected')
    await vi.advanceTimersByTimeAsync(500)
    peer.become('connected')
    await vi.advanceTimersByTimeAsync(VOICE_CONNECT_TIMEOUT_MS)
    expect(peer.createOffer).toHaveBeenCalledTimes(1)
    peer.become('disconnected')
    await vi.advanceTimersByTimeAsync(VOICE_CONNECT_TIMEOUT_MS)
    expect(peer.createOffer).toHaveBeenLastCalledWith({ iceRestart: true })
  })

  it('cancels recovery after late success and never resets peers on a microphone tap', async () => {
    const { voice, connections } = setup()
    const { room, tell, send } = fakeRoom()
    voice.enter(room, 'p-me')
    tell(VOICE_MSG.paired, PAIRED)
    await vi.advanceTimersByTimeAsync(2 * VOICE_CONNECT_TIMEOUT_MS)
    connections[0]!.become('connected')
    await voice.openMic()
    await vi.advanceTimersByTimeAsync(VOICE_CONNECT_TIMEOUT_MS)
    expect(connections[0]!.close).not.toHaveBeenCalled()
    expect(send.mock.calls.filter(([type]) => type === VOICE_MSG.set)).toHaveLength(1)
    expect(send.mock.calls.filter(([type]) => type === VOICE_MSG.retry)).toHaveLength(0)
  })

  it('retires a pending retry on drop or shutdown and never sends it to the next room', async () => {
    const { voice } = setup()
    const first = fakeRoom()
    voice.enter(first.room, 'p-me')
    first.tell(VOICE_MSG.paired, { ...PAIRED, offers: false })
    await vi.advanceTimersByTimeAsync(2 * VOICE_CONNECT_TIMEOUT_MS)
    first.drop()
    const next = fakeRoom()
    voice.enter(next.room, 'p-me')
    await vi.advanceTimersByTimeAsync(VOICE_CONNECT_TIMEOUT_MS)
    expect(next.send).toHaveBeenCalledTimes(1)
    expect(first.send).toHaveBeenCalledTimes(1)
  })

  it('accepts the useful candidates after a rejected one and still answers the offer', async () => {
    const { voice, connections } = setup()
    const { room, tell, send } = fakeRoom()
    voice.enter(room, 'p-me')
    tell(VOICE_MSG.paired, { ...PAIRED, offers: false })
    const add = connections[0]!.addIceCandidate
    add.mockRejectedValueOnce(new Error('stale candidate'))
    const candidates = ['stale', 'good'].map((candidate) => ({ candidate, sdpMid: '0', sdpMLineIndex: 0 }))
    tell(VOICE_MSG.signal, { pair: 'x', candidates })
    tell(VOICE_MSG.signal, { pair: 'x', description: { type: 'offer', sdp: 'theirs' } })
    await vi.advanceTimersByTimeAsync(VOICE_SIGNAL_EVERY_MS)
    expect(add).toHaveBeenLastCalledWith(candidates[1])
    expect(send).toHaveBeenLastCalledWith(VOICE_MSG.signal, {
      pair: 'x',
      description: { type: 'answer', sdp: 'answer' },
    })
    add.mockRejectedValueOnce(new Error('invalid'))
    tell(VOICE_MSG.signal, { pair: 'x', candidates })
    await settle()
    expect(add).toHaveBeenCalledTimes(4)
  })

  it('sends no mic outside hearing range, in a different area or without positions, even when joining open', async () => {
    const { voice, connections, track, makeSpeaker } = setup()
    const { room, tell, farmers } = fakeRoom()
    voice.enter(room, 'p-me')
    const ana = farmers.get('ana')!
    ana.x = VOICE_DISTANCE.silentTiles
    await voice.openMic()
    tell(VOICE_MSG.paired, PAIRED)
    const peer = connections[0]!
    peer.ontrack!({ track: { muted: false } })
    const update = async () => {
      voice.update(1, vi.fn())
      await settle()
    }
    await update()
    expect(peer.saying).toBeNull()
    expect(makeSpeaker).not.toHaveBeenCalled()
    ana.x = 1
    await update()
    expect(peer.saying).toBe(track)
    expect(makeSpeaker).toHaveBeenCalledOnce()
    ana.area = 'house'
    await update()
    expect(peer.saying).toBeNull()
    ana.area = 'farm'
    await update()
    expect(peer.saying).toBe(track)
    farmers.delete('me')
    await update()
    expect(peer.saying).toBeNull()
    expect(peer.close).not.toHaveBeenCalled()
    expect(peer.createOffer).toHaveBeenCalledTimes(1)
  })

  it('does not build audio graphs or sample an analyser for silent remote tracks', () => {
    const { voice, connections, makeSpeaker, speaker } = setup()
    const { room, tell } = fakeRoom()
    voice.enter(room, 'p-me')
    tell(VOICE_MSG.paired, PAIRED)
    const track = { muted: true }
    connections[0]!.ontrack!({ track })
    voice.update(1, vi.fn())
    expect(makeSpeaker).not.toHaveBeenCalled()
    track.muted = false
    voice.update(2, vi.fn())
    expect(makeSpeaker).toHaveBeenCalledOnce()
    track.muted = true
    voice.update(3, vi.fn())
    expect(speaker.heardVolume).toHaveBeenCalledOnce()
  })

  it('paces setup and retries in a room of 30 even when all peers time out together', async () => {
    const { voice, getUserMedia } = setup()
    const { room, tell, send } = fakeRoom()
    voice.enter(room, 'p-me')
    send.mockClear()
    const count = PLAYER_GROUP_MAX - 1
    for (let i = 0; i < count; i++) tell(VOICE_MSG.paired, { pair: String(i), sessionId: String(i), offers: true })
    const sent: string[] = []
    for (let i = 0; i < 50; i++) {
      await vi.advanceTimersByTimeAsync(1000)
      expect(send.mock.calls.length).toBeLessThanOrEqual(VOICE_SIGNAL_LIMITS.perSecond)
      sent.push(...send.mock.calls.map(([type]) => type as string))
      send.mockClear()
    }
    expect(sent.filter((type) => type === VOICE_MSG.retry)).toHaveLength(count)
    expect(getUserMedia).not.toHaveBeenCalled()
  })

  it('closes just the unsafe connection if the browser cannot detach an out-of-range mic', async () => {
    const { voice, connections } = setup()
    const { room, tell, farmers, send } = fakeRoom()
    voice.enter(room, 'p-me')
    tell(VOICE_MSG.paired, PAIRED)
    await voice.openMic()
    await settle()
    connections[0]!.sender.replaceTrack.mockRejectedValueOnce(new Error('device error'))
    farmers.get('ana')!.x = VOICE_DISTANCE.silentTiles
    voice.update(1, vi.fn())
    await vi.advanceTimersByTimeAsync(VOICE_PAIRING.retryMs + VOICE_SIGNAL_EVERY_MS)
    expect(connections[0]!.close).toHaveBeenCalledOnce()
    expect(send).toHaveBeenCalledWith(VOICE_MSG.retry, { pair: 'x' })
    expect(voice.isMicOpen).toBe(true)
  })

  it.each([
    [TRAVEL_MSG.traveled, { door: 'porteira', mapId: 'trilha' }],
    [BREJO_MSG.rescued, {}],
  ] as const)('carries one open mic on %s without sending anything to the old room', async (type, message) => {
    const { voice, connections, track, getUserMedia } = setup()
    const first = fakeRoom()
    const leave = voice.enter(first.room, 'p-me')
    await voice.openMic()
    first.tell(VOICE_MSG.paired, PAIRED)
    await settle()
    first.tell(type, message)
    expect(connections[0]!.close).toHaveBeenCalledOnce()
    first.tell(VOICE_MSG.paired, { ...PAIRED, pair: 'late' })
    expect(connections).toHaveLength(1)
    leave()
    expect(voice.isMicOpen).toBe(true)
    const next = fakeRoom()
    voice.enter(next.room, 'p-me')
    next.tell(VOICE_MSG.paired, PAIRED)
    await settle()
    expect(connections[1]!.saying).toBe(track)
    await vi.advanceTimersByTimeAsync(VOICE_TRAVEL_MAX_MS * 2)
    expect(getUserMedia).toHaveBeenCalledOnce()
    expect(track.stop).not.toHaveBeenCalled()
    expect(voice.isMicOpen).toBe(true)
  })

  it('keeps the open microphone through a map that loads slower than its first doc may take', async () => {
    const { voice, track } = setup()
    const first = fakeRoom()
    const leave = voice.enter(first.room, 'p-me')
    await voice.openMic()
    first.tell(TRAVEL_MSG.traveled, { mapId: 'vila' })
    leave()
    await vi.advanceTimersByTimeAsync(JOIN_DOC_TIMEOUT_MS * 2)
    voice.enter(fakeRoom().room, 'p-me')
    expect(voice.isMicOpen).toBe(true)
    expect(track.stop).not.toHaveBeenCalled()
  })

  it('does not reopen a muted mic on travel or transfer across a different login', async () => {
    const { voice, track, getUserMedia } = setup()
    const first = fakeRoom()
    const leave = voice.enter(first.room, 'p-me')
    await voice.openMic()
    voice.closeMic()
    first.tell(TRAVEL_MSG.traveled, { mapId: 'vila' })
    leave()
    const second = fakeRoom()
    const leaveAgain = voice.enter(second.room, 'p-me')
    expect(voice.isMicOpen).toBe(false)
    expect(getUserMedia).toHaveBeenCalledOnce()
    await voice.openMic()
    second.tell(TRAVEL_MSG.traveled, { mapId: 'trilha' })
    leaveAgain()
    voice.enter(fakeRoom().room, 'different')
    expect(voice.isMicOpen).toBe(false)
    expect(track.stop).toHaveBeenCalledTimes(2)
  })

  it('keeps an open microphone for a refused door and across interiors without transmitting outside', async () => {
    const { voice, connections, track, getUserMedia } = setup()
    const first = fakeRoom()
    voice.enter(first.room, 'p-me')
    await voice.openMic()
    first.tell(VOICE_MSG.paired, PAIRED)
    await settle()
    first.tell(TRAVEL_MSG.traveled, { mapId: null })
    expect(connections[0]!.saying).toBe(track)
    first.tell(TRAVEL_MSG.entered, { area: INTERIOR_MAP.barn, refused: false })
    voice.update(0, vi.fn())
    await settle()
    expect(connections[0]!.saying).toBeNull()
    expect(voice.isMicOpen).toBe(true)
    first.farmers.get('me')!.area = INTERIOR_MAP.barn
    voice.update(1, vi.fn())
    await settle()
    expect(connections[0]!.saying).toBeNull()
    first.tell(VOICE_MSG.parted, { pair: 'x' })
    first.farmers.get('ana')!.area = INTERIOR_MAP.barn
    first.tell(VOICE_MSG.paired, { ...PAIRED, pair: 'inside' })
    await settle()
    expect(connections[1]!.saying).toBe(track)
    expect(getUserMedia).toHaveBeenCalledOnce()
    expect(voice.isMicOpen).toBe(true)
  })

  it.each(['join failure', 'timeout', 'manual mute', 'drop', 'takeover'] as const)(
    'ends a mic transfer on %s',
    async (reason) => {
      const { voice, track, getUserMedia } = setup()
      const first = fakeRoom()
      const leave = voice.enter(first.room, 'p-me')
      await voice.openMic()
      first.tell(TRAVEL_MSG.traveled, { mapId: 'vila' })
      if (reason === 'drop') first.drop()
      if (reason === 'takeover') first.leave(FARM_CLOSE.replaced)
      leave()
      if (reason === 'manual mute') voice.closeMic()
      if (reason === 'join failure') voice.cancelTravel()
      if (reason === 'timeout') await vi.advanceTimersByTimeAsync(VOICE_TRAVEL_MAX_MS * 2)
      expect(track.stop).toHaveBeenCalledOnce()
      voice.enter(fakeRoom().room, 'p-me')
      expect(voice.isMicOpen).toBe(false)
      expect(getUserMedia).toHaveBeenCalledOnce()
    },
  )

  it.each([FARM_CLOSE.replaced, 1000])(
    'stops capture, peers and input on a terminal leave %s without waiting for scene shutdown',
    async (code) => {
      const { voice, connections, track, getUserMedia } = setup()
      const first = fakeRoom()
      voice.enter(first.room, 'p-me')
      await voice.openMic()
      first.tell(VOICE_MSG.paired, PAIRED)
      first.leave(code)
      expect(voice.isMicOpen).toBe(false)
      expect(track.stop).toHaveBeenCalledOnce()
      expect(connections[0]!.close).toHaveBeenCalledOnce()
      expect(voice.currentRoom).toBeUndefined()
      expect(await voice.openMic()).toBe('cancelled')
      expect(getUserMedia).toHaveBeenCalledOnce()
    },
  )

  it.each([
    [TRAVEL_MSG.entered, { area: INTERIOR_MAP.barn, refused: false }],
    [TRAVEL_MSG.entered, { area: 'farm', refused: false }],
    [TRAVEL_MSG.traveled, { mapId: 'trilha' }],
    [BREJO_MSG.rescued, {}],
  ] as const)('cancels a pending microphone permission on %s %j', async (type, message) => {
    const { voice, getUserMedia, stream, track } = setup()
    let allow: (stream: MediaStream) => void = () => undefined
    getUserMedia.mockImplementationOnce(() => new Promise((resolve) => (allow = resolve)))
    const first = fakeRoom()
    voice.enter(first.room, 'p-me')
    const request = voice.openMic()
    first.tell(type, message)
    allow(stream)
    expect(await request).toBe('cancelled')
    expect(track.stop).toHaveBeenCalledOnce()
    expect(voice.isMicOpen).toBe(false)
  })

  it('cancels a permission answered after another tab took over the seat', async () => {
    const { voice, getUserMedia, stream, track } = setup()
    let allow: (stream: MediaStream) => void = () => undefined
    getUserMedia.mockImplementationOnce(() => new Promise((resolve) => (allow = resolve)))
    const first = fakeRoom()
    voice.enter(first.room, 'p-me')
    const request = voice.openMic()
    first.leave(FARM_CLOSE.replaced)
    allow(stream)
    expect(await request).toBe('cancelled')
    expect(track.stop).toHaveBeenCalledOnce()
    expect(voice.isMicOpen).toBe(false)
  })
})
