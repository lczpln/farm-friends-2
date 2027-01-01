import type Phaser from 'phaser'
import { beforeEach, expect, it, vi } from 'vitest'
import { NpcSpeech } from './NpcSpeech'

const { openBox, boxes } = vi.hoisted(() => {
  const boxes: FakeBox[] = []
  class FakeBox {
    isOnLastPage = false
    lines: readonly string[] = []
    closes = () => {}
    speaks = (_speaking: boolean) => {}
    container = { destroy: vi.fn() }
    owns = (object: unknown) => object === this
    say(lines: readonly string[], onDone: () => void) {
      this.lines = lines
      this.closes = onDone
    }
    whileSpeaking(listener: (speaking: boolean) => void) {
      this.speaks = listener
    }
  }
  const openBox = () => {
    const box = new FakeBox()
    boxes.push(box)
    return box
  }
  return { openBox, boxes }
})
vi.mock('phaser', () => ({
  default: { Scale: { Events: { RESIZE: 'resize' } }, Scenes: { Events: { SHUTDOWN: 'shutdown' } } },
}))
vi.mock('./openNpcBox', () => ({ openNpcBox: openBox }))

function speechOf(): NpcSpeech {
  const scene = { scale: { on: vi.fn(), off: vi.fn() }, events: { once: vi.fn() } } as unknown as Phaser.Scene
  return new NpcSpeech({ scene, play: vi.fn(), body: () => 'mulher', bottom: () => 0 })
}

beforeEach(() => {
  boxes.length = 0
})

it('keeps a line until the player taps it closed, and that tap is still its own (#657)', () => {
  const speech = speechOf()
  const onDone = vi.fn()
  speech.say({ npc: 'cedinho', words: 'Ô, {sobrinho}!', onDone })
  expect(boxes[0]!.lines).toEqual(['Ô, sobrinha!'])
  expect(speech.speaking).toBe('cedinho')
  expect(speech.saying).toBe('Ô, sobrinha!')
  expect(speech.say({ npc: 'ana', words: 'Oi!' }), 'one box at a time').toBeUndefined()
  boxes[0]!.closes()
  expect(onDone).toHaveBeenCalledOnce()
  expect(speech.isOpen).toBe(false)
  expect(speech.owns(boxes[0] as unknown as Phaser.GameObjects.GameObject)).toBe(true)
})

it('says what waits its turn one line after the other', () => {
  const speech = speechOf()
  for (const words of ['Um.', 'Dois.']) speech.sayInTurn({ npc: 'danilo', words })
  expect(boxes).toHaveLength(1)
  boxes[0]!.closes()
  expect(boxes[1]!.lines).toEqual(['Dois.'])
  speech.hush()
  expect(speech.isOpen).toBe(false)
})

it('tells once that the last line is all on show, also when it is tapped away at once', () => {
  const speech = speechOf()
  const onTyped = vi.fn()
  speech.say({ npc: 'wilso', words: ['Um.', 'Dois.'], onTyped })
  const [box] = boxes
  box!.speaks(false)
  expect(onTyped).not.toHaveBeenCalled()
  box!.isOnLastPage = true
  box!.speaks(false)
  box!.closes()
  expect(onTyped).toHaveBeenCalledOnce()
  speech.say({ npc: 'wilso', words: 'Três.', onTyped })
  boxes[1]!.closes()
  expect(onTyped).toHaveBeenCalledTimes(2)
})
