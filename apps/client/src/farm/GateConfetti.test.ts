import type Phaser from 'phaser'
import { expect, it, vi } from 'vitest'
import { CONFETTI } from '../constants/gateDecorations'
import { GateConfetti } from './GateConfetti'

function fixture() {
  const bit = () => {
    const image = { setDepth: () => image, setVisible: () => image, setPosition: () => image, setAlpha: () => image }
    return image
  }
  const made = vi.fn(bit)
  const confetti = new GateConfetti({ add: { rectangle: made } } as unknown as Phaser.Scene, CONFETTI.reach.farm)
  const gate = { x: 0, y: 0, visible: true }
  const far = { x: CONFETTI.reach.farm * 3, y: 0 }
  const near = { x: 0, y: 0 }
  const seen = (...feet: { x: number; y: number }[]) => {
    confetti.update(100, [gate], feet)
    return confetti.count
  }
  const wait = (ms: number, ...feet: { x: number; y: number }[]) => confetti.update(ms, [gate], feet)
  return { seen, near, far, wait, made }
}

it('greets who comes by, not who was already there', () => {
  const { seen, near, far } = fixture()
  expect(seen(near, far)).toBe(0)
  expect(seen(near, far)).toBe(0)
  expect(seen(near, near)).toBe(CONFETTI.count)
})

it('rests before it throws again, and uses the bits that are gone', () => {
  const { seen, near, far, wait, made } = fixture()
  seen(far)
  expect(seen(near)).toBe(CONFETTI.count)
  seen(far)
  expect(seen(near)).toBe(CONFETTI.count)
  wait(CONFETTI.livesFor * 1000, far)
  expect(seen(near)).toBe(CONFETTI.count)
  expect(made).toHaveBeenCalledTimes(CONFETTI.count)
})
